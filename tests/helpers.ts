import { expect, type APIRequestContext } from "@playwright/test";
import { createHash, createHmac, randomUUID } from "node:crypto";

/** All personal data in tests is synthetic (example names, 0900-000-xxx style numbers). */
export const ADMIN = { email: "allen@test.local", password: "Test-Password-123" };

export class Visitor {
  token = "";
  constructor(private api: APIRequestContext) {}
  private h() { return { "x-visitor-token": this.token }; }
  async start(opts: { lang?: "vi" | "zh" | "en"; talentPool?: boolean; source?: string; campaign?: string } = {}) {
    const s = await (await this.api.post("/api/public/session", { data: {} })).json();
    this.token = s.token;
    const r = await this.api.post("/api/public/consent", { headers: this.h(), data: { token: this.token, lang: opts.lang ?? "vi", talentPool: !!opts.talentPool, source: opts.source, campaign: opts.campaign } });
    expect(r.ok()).toBeTruthy();
    return r.json();
  }
  async say(text: string) {
    const r = await this.api.post("/api/public/message", { headers: this.h(), data: { token: this.token, text } });
    expect(r.status(), await r.text()).toBe(200);
    const j = await r.json();
    return { ...j, reply: (j.replies ?? []).map((m: any) => m.content).join("\n") as string };
  }
  async state() { return (await this.api.get("/api/public/state", { headers: this.h() })).json(); }
  async raw(path: string, data: unknown = {}) { return this.api.post(`/api/public${path}`, { headers: this.h(), data: { token: this.token, ...(data as object) } }); }
  async get(path: string) { return this.api.get(`/api/public${path}`, { headers: this.h() }); }
}

export class Admin {
  csrf = "";
  constructor(public api: APIRequestContext) {}
  async login(email = ADMIN.email, password = ADMIN.password) {
    const r = await this.api.post("/api/admin/login", { data: { email, password } });
    expect(r.status(), await r.text()).toBe(200);
    this.csrf = (await r.json()).csrf;
    return this;
  }
  get(path: string) { return this.api.get(`/api/admin${path}`); }
  async json(path: string) { const r = await this.get(path); expect(r.status(), await r.text()).toBe(200); return r.json(); }
  post(path: string, data: unknown = {}) { return this.api.post(`/api/admin${path}`, { data, headers: { "x-csrf-token": this.csrf } }); }
  patch(path: string, data: unknown = {}) { return this.api.patch(`/api/admin${path}`, { data, headers: { "x-csrf-token": this.csrf } }); }
  del(path: string) { return this.api.delete(`/api/admin${path}`, { headers: { "x-csrf-token": this.csrf } }); }
  /** Find the dashboard records belonging to a widget visitor (website conversation key = web:sha256("visitor:"+token)). */
  async candidateByVisitor(v: Visitor) {
    const key = "web:" + createHash("sha256").update("visitor:" + v.token).digest("hex");
    for (const row of (await this.json("/conversations?channel=website")).conversations as any[]) {
      const conv = await this.json(`/conversations/${row.id}`);
      if (conv.conversation.conversation_id === key) return { ...(await this.json(`/candidates/${row.candidate_id}`)), conversation: conv.conversation, messages: conv.messages };
    }
    throw new Error("candidate not found for visitor");
  }
}

export const fbSign = (body: string) => "sha256=" + createHmac("sha256", "e2e-fb-secret").update(body).digest("hex");
export const zaloSign = (body: string, ts: string) => "mac=" + createHash("sha256").update("e2e-zalo-app" + body + ts + "e2e-zalo-oa-secret").digest("hex");
export const uid = () => randomUUID().slice(0, 8);
