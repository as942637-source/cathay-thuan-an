/**
 * Channel adapters. Every platform plugs into the SAME agent and database through this interface.
 *
 * Honesty rules (CRITICAL DEVELOPMENT RULES 3 & 6):
 *  - Without credentials an adapter never pretends to deliver. send() returns `mock` (sandbox, non-production)
 *    or `not_configured` (production), and the dashboard shows exactly that.
 *  - Messaging windows are enforced before any outbound call: outside the window send() returns
 *    `blocked_policy` instead of messaging the user.
 *  - No unofficial scraping, no simulated logins, no bulk unsolicited messages.
 *
 * Facts about each platform API (endpoints, signatures, windows) and how sure we are of them are recorded
 * in CHANNEL_INTEGRATION.md. Items marked UNVERIFIED there must be re-checked against the official
 * console when the real app credentials are created.
 */
import { config } from "../lib/config.js";
import { hmacSha256, safeEqual, sha256 } from "../lib/crypto.js";
import type { AdapterStatus, ChannelAdapter, InboundMessage, SendOptions, SendResult } from "./types.js";
import { withinWindow } from "./types.js";

const sandboxOr = (missing: string[]): AdapterStatus["mode"] =>
  missing.length === 0 ? "live" : config.channelSandbox ? "sandbox" : "off";

const unconfigured = (): SendResult =>
  config.channelSandbox ? { status: "mock", error: "sandbox: credentials not configured, nothing was sent" }
                        : { status: "not_configured", error: "channel credentials not configured" };

async function postJson(url: string, body: unknown, headers: Record<string, string> = {}): Promise<{ ok: boolean; status: number; json: any }> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  let json: any = null;
  try { json = await res.json(); } catch { /* empty */ }
  return { ok: res.ok, status: res.status, json };
}

/* ================================================================== WEBSITE */
export const websiteAdapter: ChannelAdapter = {
  channel: "website",
  status: () => ({ channel: "website", mode: "live", configured: true, missing: [], notes: ["Messages are delivered to the chat widget (it polls for manager replies)."] }),
  // The widget fetches its messages from the API; nothing to push.
  send: async () => ({ status: "stored" }),
};

/* ================================================================== ZALO OA */
// Webhook: POST JSON, header X-ZEvent-Signature = "mac=" + sha256(appId + rawBody + timestamp + OASecretKey)  [UNVERIFIED]
// Send (consultation message): POST https://openapi.zalo.me/v3.0/oa/message/cs, header access_token  [UNVERIFIED]
export const zaloAdapter: ChannelAdapter = {
  channel: "zalo",
  status() {
    const missing = [
      !config.zalo.appId && "ZALO_APP_ID",
      !config.zalo.oaSecretKey && "ZALO_OA_SECRET_KEY",
      !config.zalo.accessToken && "ZALO_OA_ACCESS_TOKEN",
    ].filter(Boolean) as string[];
    return {
      channel: "zalo", mode: sandboxOr(missing), configured: missing.length === 0, missing,
      notes: [
        `Consultation messages only within ${config.windows.zalo}h of the user's last message (ZALO_WINDOW_HOURS).`,
        "API access needs an approved OA on a package that includes OpenAPI; templates (ZBS) need Zalo approval.",
      ],
    };
  },
  verifySignature(raw, headers) {
    if (!config.zalo.oaSecretKey || !config.zalo.appId) return config.channelSandbox; // sandbox accepts test payloads
    const header = (headers.get("x-zevent-signature") ?? "").replace(/^mac=/, "");
    let ts = "";
    try { ts = String(JSON.parse(raw).timestamp ?? ""); } catch { return false; }
    const expected = sha256(config.zalo.appId + raw + ts + config.zalo.oaSecretKey);
    return !!header && safeEqual(header, expected);
  },
  parse(raw) {
    const e = JSON.parse(raw);
    if (e.event_name !== "user_send_text" || !e.sender?.id || typeof e.message?.text !== "string") return [];
    return [{
      channel: "zalo",
      externalEventId: String(e.message.msg_id ?? `${e.sender.id}:${e.timestamp}`),
      externalUserId: String(e.sender.id),
      conversationKey: `zalo:${e.sender.id}`,
      text: e.message.text,
      timestamp: new Date(Number(e.timestamp) || Date.now()),
      referral: { source: "zalo" },
    } satisfies InboundMessage];
  },
  async send(userId, text, opts: SendOptions) {
    if (!zaloAdapter.status().configured) return unconfigured();
    if (!withinWindow(opts.lastInboundAt, config.windows.zalo)) {
      return { status: "blocked_policy", error: `outside the ${config.windows.zalo}h consultation window` };
    }
    try {
      const r = await postJson("https://openapi.zalo.me/v3.0/oa/message/cs",
        { recipient: { user_id: userId }, message: { text: text.slice(0, 2000) } },
        { access_token: config.zalo.accessToken });
      if (r.ok && (r.json?.error === 0 || r.json?.error === undefined)) return { status: "sent", externalId: r.json?.data?.message_id };
      return { status: "failed", error: `zalo ${r.status}: ${r.json?.message ?? "error"} (${r.json?.error ?? ""})` };
    } catch (e: any) {
      return { status: "failed", error: `zalo request failed: ${e.message}` };
    }
  },
};

/* ================================================================== FACEBOOK MESSENGER */
export const facebookAdapter: ChannelAdapter = {
  channel: "facebook",
  status() {
    const missing = [
      !config.facebook.appSecret && "FB_APP_SECRET",
      !config.facebook.verifyToken && "FB_VERIFY_TOKEN",
      !config.facebook.pageAccessToken && "FB_PAGE_ACCESS_TOKEN",
    ].filter(Boolean) as string[];
    return {
      channel: "facebook", mode: sandboxOr(missing), configured: missing.length === 0, missing,
      notes: [
        `Standard messaging window ${config.windows.facebook}h. Manager replies up to 7 days use the HUMAN_AGENT tag only if FB_HUMAN_AGENT_ENABLED=true (needs Meta approval).`,
        "pages_messaging requires App Review (Advanced Access).",
      ],
    };
  },
  verifySignature(raw, headers) {
    if (!config.facebook.appSecret) return config.channelSandbox;
    const header = headers.get("x-hub-signature-256") ?? "";
    const expected = "sha256=" + hmacSha256(config.facebook.appSecret, raw);
    return safeEqual(header, expected);
  },
  parse(raw) {
    const body = JSON.parse(raw);
    if (body.object !== "page") return [];
    const out: InboundMessage[] = [];
    for (const entry of body.entry ?? []) {
      for (const m of entry.messaging ?? []) {
        const text: string | undefined = m.message?.text ?? m.postback?.title;
        if (!m.sender?.id || m.message?.is_echo || !text) continue;
        const ref = m.referral ?? m.message?.referral ?? m.postback?.referral;
        out.push({
          channel: "facebook",
          externalEventId: m.message?.mid ?? `${m.sender.id}:${m.timestamp}`,
          externalUserId: String(m.sender.id),
          conversationKey: `fb:${entry.id}:${m.sender.id}`,
          text,
          timestamp: new Date(m.timestamp ?? Date.now()),
          referral: ref ? { source: ref.ad_id ? "paid_ads" : "facebook", adId: ref.ad_id, ref: ref.ref, campaignCode: typeof ref.ref === "string" ? (ref.ref.match(/(?:^|[&;,])campaign=([^&;,]+)/)?.[1] ?? ref.ref) : undefined } : { source: "facebook" },
        });
      }
    }
    return out;
  },
  async send(psid, text, opts) {
    if (!facebookAdapter.status().configured) return unconfigured();
    const inWindow = withinWindow(opts.lastInboundAt, config.windows.facebook);
    const humanAgentOk = opts.fromHuman && process.env.FB_HUMAN_AGENT_ENABLED === "true" && withinWindow(opts.lastInboundAt, 24 * 7);
    if (!inWindow && !humanAgentOk) return { status: "blocked_policy", error: "outside the 24h Messenger window" };
    const body: Record<string, unknown> = {
      recipient: { id: psid },
      message: { text: text.slice(0, 2000) },
      messaging_type: inWindow ? "RESPONSE" : "MESSAGE_TAG",
      ...(inWindow ? {} : { tag: "HUMAN_AGENT" }),
    };
    try {
      const r = await postJson(`https://graph.facebook.com/${config.facebook.graphVersion}/me/messages`, body,
        { Authorization: `Bearer ${config.facebook.pageAccessToken}` });
      return r.ok ? { status: "sent", externalId: r.json?.message_id } : { status: "failed", error: `messenger ${r.status}: ${r.json?.error?.message ?? ""}` };
    } catch (e: any) {
      return { status: "failed", error: `messenger request failed: ${e.message}` };
    }
  },
};

/* ================================================================== TIKTOK */
// TikTok Business Messaging is gated (approval / partner access) and Vietnam availability is unconfirmed.
// Until access is granted the adapter only accepts the documented SANDBOX payload so the rest of the
// pipeline can be tested; phase 1 uses TikTok as a traffic source (?source=tiktok links) instead.
export const tiktokAdapter: ChannelAdapter = {
  channel: "tiktok",
  status() {
    const missing = [!config.tiktok.appSecret && "TIKTOK_APP_SECRET", !config.tiktok.accessToken && "TIKTOK_ACCESS_TOKEN", !config.tiktok.businessId && "TIKTOK_BUSINESS_ID"].filter(Boolean) as string[];
    return {
      channel: "tiktok", mode: missing.length ? sandboxOr(missing) : "sandbox", configured: false, missing: missing.length ? missing : ["TikTok Business Messaging API approval"],
      notes: [
        "Live DM integration is NOT implemented until API access is approved and the official webhook/send spec can be verified.",
        "Phase 1: TikTok videos link to the website with ?source=tiktok&campaign=<code>.",
      ],
    };
  },
  verifySignature(raw, headers) {
    if (!config.channelSandbox) return false;
    const secret = config.tiktok.appSecret || "sandbox";
    return safeEqual(headers.get("x-sandbox-signature") ?? "", hmacSha256(secret, raw));
  },
  parse(raw) {
    // Sandbox payload: { event: "message", event_id, user_id, conversation_id, text, timestamp }
    const e = JSON.parse(raw);
    if (e.event !== "message" || !e.user_id || typeof e.text !== "string") return [];
    return [{
      channel: "tiktok", externalEventId: String(e.event_id), externalUserId: String(e.user_id),
      conversationKey: `tiktok:${e.conversation_id ?? e.user_id}`, text: e.text, timestamp: new Date(e.timestamp ?? Date.now()),
      referral: { source: "tiktok", campaignCode: e.campaign },
    }];
  },
  async send() { return unconfigured(); },
};

/* ================================================================== THREADS (publishing only) */
// Threads has no general DM API. We publish recruitment content: create a container, then publish it.
export const threadsPublisher = {
  status(): AdapterStatus {
    const missing = [!config.threads.userId && "THREADS_USER_ID", !config.threads.accessToken && "THREADS_ACCESS_TOKEN"].filter(Boolean) as string[];
    return { channel: "threads", mode: sandboxOr(missing), configured: missing.length === 0, missing,
      notes: ["Publishing only (threads_content_publish). 500 characters per post, 250 posts / 24h.", "No DM automation — Threads offers no general messaging API."] };
  },
  async publish(text: string): Promise<SendResult> {
    if (text.length > 500) return { status: "failed", error: "Threads posts are limited to 500 characters" };
    if (!threadsPublisher.status().configured) return unconfigured();
    const base = `https://graph.threads.net/v1.0/${config.threads.userId}`;
    const auth = { Authorization: `Bearer ${config.threads.accessToken}` };
    try {
      const c = await postJson(`${base}/threads`, { media_type: "TEXT", text }, auth);
      if (!c.ok || !c.json?.id) return { status: "failed", error: `threads container ${c.status}: ${c.json?.error?.message ?? ""}` };
      const p = await postJson(`${base}/threads_publish`, { creation_id: c.json.id }, auth);
      return p.ok ? { status: "sent", externalId: p.json?.id } : { status: "failed", error: `threads publish ${p.status}: ${p.json?.error?.message ?? ""}` };
    } catch (e: any) {
      return { status: "failed", error: `threads request failed: ${e.message}` };
    }
  },
};

export const adapters: Record<string, ChannelAdapter> = {
  website: websiteAdapter,
  zalo: zaloAdapter,
  facebook: facebookAdapter,
  tiktok: tiktokAdapter,
};

export function channelStatuses(): AdapterStatus[] {
  return [websiteAdapter.status(), zaloAdapter.status(), facebookAdapter.status(), tiktokAdapter.status(), threadsPublisher.status()];
}
