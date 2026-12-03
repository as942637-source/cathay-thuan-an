/** Typed client for /api/admin. Session = httpOnly cookie; CSRF token is sent on every non-GET request. */

export type Role = "super_admin" | "office_staff";
export interface User { id: string; office_id: string; email: string; display_name: string; role: Role; ui_language: "vi" | "zh"; zalo_user_id: string | null }
export interface Me { user: User; csrf: string; aiMode: "mock" | "claude"; office: { id: string; name: string } }

export const MAIN_STAGES = ["new_lead", "ai_engaged", "interested", "interview_scheduled", "interview_completed", "exam_preparation", "license_obtained", "onboarding", "joined"] as const;
export const SIDE_STAGES = ["not_interested", "follow_up_later", "disqualified", "withdrawn"] as const;
export const ALL_STAGES = [...MAIN_STAGES, ...SIDE_STAGES];
export type Stage = (typeof ALL_STAGES)[number];
export const WORK_TYPES = ["full_time", "part_time", "undecided"] as const;
export const SOURCES = ["website", "zalo", "facebook", "tiktok", "threads", "qr_code", "paid_ads", "referral"] as const;
export const CHANNELS = ["website", "zalo", "facebook", "tiktok", "threads"] as const;

export interface CandidateRow {
  id: string; candidate_code: string; full_name: string | null; phone: string | null; email: string | null; work_type: string;
  recruitment_stage: Stage; lead_source: string; interest_level: string; consent_status: string; license_status: string | null;
  preferred_language: string; last_activity_at: string; created_at: string; location: string | null; campaign_name: string | null;
  assigned_name: string | null; conversation_mode: string | null; interview_status: string | null;
}
export interface Candidate extends CandidateRow {
  ai_summary: string | null; top_concerns: string[] | null; motivation: string | null; main_needs: string | null; exam_intent: string | null;
  age_or_eligibility_status: string | null; education_level: string | null; employment_status: string | null; insurance_experience: string | null;
  preferred_interview_time: string | null; campaign_id: string | null; assigned_manager: string | null; landing_page?: string | null; referrer?: string | null;
}
export interface Message { id: string; role: "candidate" | "ai" | "manager" | "system"; content: string; language: string | null; intent: string | null;
  knowledge_refs: { documentId: string; title: string; version: number }[] | null; delivery_status: string | null; delivery_error: string | null; created_at: string }
export interface ConversationRow { id: string; channel: string; mode: "ai" | "human_requested" | "human"; language: string; updated_at: string; handoff_reason: string | null;
  ai_summary: string | null; candidate_id: string; candidate_code: string; full_name: string | null; work_type: string; recruitment_stage: Stage; last_message: string | null; message_count: number }
export interface Interview { id: string; candidate_id: string; interview_date: string; interview_time: string; status: string; location: string | null; notes: string | null;
  requested_via: string | null; candidate_code: string; full_name: string | null; phone: string | null; work_type: string; interviewer_name: string | null }
export interface Delivery { status: string; error: string | null }
export interface Notification { id: string; type: string; title: string | null; payload: Record<string, unknown>; zalo_status: string; zalo_error: string | null;
  read_at: string | null; created_at: string; candidate_code: string | null; candidate_id: string | null }
export interface KbDoc { id: string; title: string; category: string; topic_key: string | null; language: string; document_content: string; source: string | null;
  approval_status: "draft" | "pending_review" | "approved" | "archived"; version: number; updated_at: string; approved_by_name?: string | null; approved_at?: string | null }
export interface Campaign { id: string; campaign_code: string; campaign_name: string; channel: string; campaign_type: string | null; status: string; budget_vnd: number | null;
  leads: number; interviews: number; joined: number; visits: number; cost_per_lead_vnd: number | null; cost_per_join_vnd: number | null; start_date?: string | null; end_date?: string | null; landing_path?: string | null }
export interface ChannelStatus { channel: string; mode: "live" | "sandbox" | "off"; configured: boolean; missing: string[]; notes: string[] }
export interface Rule { rule_key: string; enabled: boolean; config: Record<string, unknown>; def?: { key: string; title: { vi: string; zh: string }; steps: { vi: string; zh: string } } }

export class ApiError extends Error {
  constructor(public status: number, public code: string, public body: unknown) { super(code); }
}

let csrf = "";
export const setCsrf = (t: string) => { csrf = t; };
let onUnauthorized: () => void = () => {};
export const setUnauthorizedHandler = (fn: () => void) => { onUnauthorized = fn; };

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (method !== "GET") headers["X-CSRF-Token"] = csrf;
  const res = await fetch(`/api/admin${path}`, { method, headers, credentials: "same-origin", body: body === undefined ? undefined : JSON.stringify(body) });
  let data: any = null;
  const text = await res.text();
  try { data = text ? JSON.parse(text) : null; } catch { data = { error: text }; }
  if (res.status === 401 && path !== "/login") onUnauthorized();
  if (!res.ok) throw new ApiError(res.status, data?.error ?? `http_${res.status}`, data);
  return data as T;
}

const qs = (p: Record<string, string | undefined>) => {
  const s = new URLSearchParams(Object.entries(p).filter(([, v]) => v) as [string, string][]).toString();
  return s ? `?${s}` : "";
};

export const api = {
  login: (email: string, password: string) => request<{ user: User; csrf: string }>("POST", "/login", { email, password }),
  logout: () => request("POST", "/logout"),
  me: () => request<Me>("GET", "/me"),
  patchMe: (b: { ui_language?: "vi" | "zh"; zalo_user_id?: string | null }) => request("PATCH", "/me", b),

  overview: () => request<{ kpi: Record<string, number>; funnel: { steps: { key: string; value: number }[]; rates: Record<string, number | null> } | null;
    series: { day: string; leads: number; full_time: number; part_time: number }[]; notifications: Notification[] }>("GET", "/overview"),

  candidates: (f: { stage?: string; work_type?: string; source?: string; q?: string } = {}) => request<{ candidates: CandidateRow[] }>("GET", `/candidates${qs(f)}`),
  createCandidate: (b: Record<string, unknown>) => request<{ candidate: Candidate }>("POST", "/candidates", b),
  candidate: (id: string) => request<{ candidate: Candidate; campaign: Campaign | null; channels: { channel: string; created_at: string }[];
    conversations: { id: string; channel: string; mode: string; language: string; ai_summary: string | null; handoff_reason: string | null; last_inbound_at: string | null; updated_at: string }[];
    interviews: Interview[]; training: Record<string, any> | null; tasks: { id: string; title: string; status: string; due_at: string | null; type: string }[];
    consents: { consent_type: string; consent_text_version: string; consent_timestamp: string; withdrawal_timestamp: string | null; source_channel: string }[];
    activity: { action: string; actor: string; details: Record<string, unknown>; created_at: string; actor_name: string | null }[] }>("GET", `/candidates/${id}`),
  patchCandidate: (id: string, b: Record<string, unknown>) => request<{ candidate: Candidate }>("PATCH", `/candidates/${id}`, b),
  setStage: (id: string, stage: string, note?: string) => request("POST", `/candidates/${id}/stage`, { stage, note }),
  deleteCandidate: (id: string, reason: string) => request("DELETE", `/candidates/${id}?reason=${encodeURIComponent(reason)}`),
  exportUrl: (id: string) => `/api/admin/candidates/${id}/export`,

  conversations: (f: { mode?: string; channel?: string } = {}) => request<{ conversations: ConversationRow[] }>("GET", `/conversations${qs(f)}`),
  conversation: (id: string) => request<{ conversation: ConversationRow; candidate: { id: string; candidate_code: string; full_name: string | null; consent_status: string; preferred_language: string }; messages: Message[] }>("GET", `/conversations/${id}`),
  takeover: (id: string) => request("POST", `/conversations/${id}/takeover`),
  returnToAi: (id: string) => request("POST", `/conversations/${id}/return-to-ai`),
  sendMessage: (id: string, text: string) => request<{ message: Message }>("POST", `/conversations/${id}/messages`, { text }),

  interviews: (status?: string) => request<{ interviews: Interview[]; slots: { date: string; time: string }[] }>("GET", `/interviews${qs({ status })}`),
  createInterview: (b: { candidate_id: string; date: string; time: string }) => request("POST", "/interviews", b),
  patchInterview: (id: string, b: Record<string, unknown>) => request<{ interview: Interview; delivery: Delivery | null }>("PATCH", `/interviews/${id}`, b),

  training: () => request<{ training: Record<string, any>[] }>("GET", "/training"),
  patchTraining: (cid: string, b: Record<string, unknown>) => request("PATCH", `/training/${cid}`, b),

  campaigns: () => request<{ campaigns: Campaign[]; base_url: string }>("GET", "/campaigns"),
  createCampaign: (b: Record<string, unknown>) => request("POST", "/campaigns", b),
  patchCampaign: (id: string, b: Record<string, unknown>) => request("PATCH", `/campaigns/${id}`, b),
  content: () => request<{ posts: { id: string; text: string; status: string; error: string | null; created_at: string; published_at: string | null }[]; threads: ChannelStatus }>("GET", "/content"),
  createPost: (b: { text: string; campaign_id?: string | null; publish: boolean }) => request<{ post: { status: string; error: string | null } }>("POST", "/content", b),

  knowledge: () => request<{ documents: KbDoc[]; conflicts: { topic_key: string; language: string; documents: { id: string; title: string }[] }[]; categories: string[] }>("GET", "/knowledge"),
  kbDoc: (id: string) => request<{ document: KbDoc; versions: { version: number; title: string; approval_status: string; created_at: string; changed_by_name: string | null; document_content: string }[] }>("GET", `/knowledge/${id}`),
  kbCreate: (b: Record<string, unknown>) => request<{ document: KbDoc }>("POST", "/knowledge", b),
  kbUpdate: (id: string, b: Record<string, unknown>) => request<{ document: KbDoc }>("PATCH", `/knowledge/${id}`, b),
  kbStatus: (id: string, status: string) => request<{ document: KbDoc; conflicts: unknown[] }>("POST", `/knowledge/${id}/status`, { status }),
  kbDelete: (id: string) => request("DELETE", `/knowledge/${id}`),
  kbSearch: (q: string) => request<{ hits: { document_id: string; title: string; category: string; version: number; language: string; content: string; score: number }[]; conflicts: string[] }>("GET", `/knowledge/search${qs({ q })}`),

  automation: () => request<{ rules: Rule[]; runs: { rule_key: string; status: string; details: unknown; created_at: string; candidate_code: string | null }[] }>("GET", "/automation"),
  patchRule: (key: string, b: { enabled?: boolean; config?: Record<string, unknown> }) => request("PATCH", `/automation/${key}`, b),
  runFollowUp: () => request<{ created: number }>("POST", "/automation/run-follow-up"),

  patchTask: (id: string, status: string) => request("PATCH", `/tasks/${id}`, { status }),
  markAllRead: () => request("POST", "/notifications/read"),

  analytics: (period: string) => request<{ funnel: { steps: { key: string; value: number }[]; rates: Record<string, number | null>; work_type: Record<string, number> };
    channels: { source: string; leads: number; qualified_conversations: number; interviews: number; joined: number; visits: number }[]; campaigns: Campaign[];
    series: { day: string; leads: number; full_time: number; part_time: number }[] }>("GET", `/analytics?period=${period}`),
  insights: (period: string) => request<{ top_topics: { category: string; title: string; times_used: number }[]; knowledge_gaps: { question: string; created_at: string }[];
    concerns: { concern: string; n: number }[]; drop_off: { stage: string; n: number }[];
    priority: { id: string; candidate_code: string; full_name: string | null; work_type: string; recruitment_stage: string; score: number; not_contacted: boolean }[];
    suggestions: { vi: string; zh: string }[] }>("GET", `/insights?period=${period}`),

  settings: () => request<{ office: { name: string }; ai: { mode: string; model: string | null; effort: string; key_configured: boolean }; database: { driver: string };
    channels: ChannelStatus[]; interview: { weekdays: number[]; times: string[]; daysAhead: number; location: { vi: string; zh: string; en: string } };
    privacy: { retention_days: number; consent_text_version: string };
    users: { id: string; email: string; display_name: string; role: Role; active: boolean; last_login_at: string | null }[] }>("GET", "/settings"),
  putInterviewSettings: (b: Record<string, unknown>) => request("PUT", "/settings/interview", b),
  createUser: (b: Record<string, unknown>) => request("POST", "/users", b),
  patchUser: (id: string, b: { active?: boolean; role?: Role }) => request("PATCH", `/users/${id}`, b),
  audit: () => request<{ logs: { id: string; action: string; actor: string; actor_name: string | null; candidate_code: string | null; details: unknown; created_at: string }[] }>("GET", "/audit"),
};

/** Human message for an ApiError. */
export function errMsg(e: unknown): string {
  if (e instanceof ApiError) {
    const issues = (e.body as any)?.issues;
    if (Array.isArray(issues) && issues.length) return `${e.code}: ${issues.map((i: any) => `${(i.path ?? []).join(".")} ${i.message}`).join("; ")}`;
    return e.code;
  }
  return e instanceof Error ? e.message : String(e);
}
