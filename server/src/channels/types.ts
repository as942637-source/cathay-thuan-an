export type Channel = "website" | "zalo" | "facebook" | "tiktok" | "threads";

/** A message from a candidate, normalised from any platform. */
export interface InboundMessage {
  channel: Channel;
  externalEventId: string;          // for idempotency (platforms retry webhooks)
  externalUserId: string;           // platform user id (website: hashed visitor token)
  conversationKey: string;          // stable thread id on that platform
  text: string;
  timestamp: Date;
  /** Attribution: ad id, m.me ref, utm campaign … */
  referral?: { source?: string; campaignCode?: string; adId?: string; ref?: string; landingPage?: string };
  displayName?: string;
}

export type DeliveryStatus = "sent" | "mock" | "failed" | "blocked_policy" | "not_configured" | "stored";

export interface SendResult { status: DeliveryStatus; error?: string; externalId?: string }

export interface SendOptions {
  /** Last time the user wrote to us — platform messaging windows are measured from it. */
  lastInboundAt: Date | null;
  /** True when a human manager (not the AI) is sending; enables HUMAN_AGENT-type exceptions where allowed. */
  fromHuman?: boolean;
}

export interface AdapterStatus {
  channel: Channel;
  mode: "live" | "sandbox" | "off";
  configured: boolean;
  missing: string[];
  notes: string[];
}

export interface ChannelAdapter {
  channel: Channel;
  status(): AdapterStatus;
  /** Verify the webhook signature against the RAW body. Returns false to reject (401). */
  verifySignature?(rawBody: string, headers: Headers): boolean;
  parse?(rawBody: string): InboundMessage[];
  send(externalUserId: string, text: string, opts: SendOptions): Promise<SendResult>;
}

export function withinWindow(last: Date | null, hours: number): boolean {
  return !!last && Date.now() - last.getTime() <= hours * 3600_000;
}
