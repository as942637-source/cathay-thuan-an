import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import type { Ctx, Stage } from "../services/core.js";
import { AI_ALLOWED_STAGES, stageRank } from "../services/core.js";
import { AI_PROFILE_FIELDS, getCandidate, setStage, updateCandidate, type Candidate } from "../services/candidates.js";
import { searchKnowledge, POLICY_CATEGORIES, KB_CATEGORIES } from "../services/knowledge.js";
import { availableSlots, requestInterview } from "../services/interviews.js";
import { requestHuman, type Conversation } from "../services/conversations.js";
import { notify } from "../services/notifications.js";
import { emit, type AutomationEvent } from "../services/automation.js";
import { audit } from "../services/core.js";

/** Everything a tool run produced, so the orchestrator can log it next to the reply. */
export interface TurnEffects {
  knowledgeRefs: { documentId: string; title: string; version: number }[];
  intents: string[];
  handoff: boolean;
  events: AutomationEvent[];
}
export const newEffects = (): TurnEffects => ({ knowledgeRefs: [], intents: [], handoff: false, events: [] });

export interface ToolEnv { ctx: Ctx; conversation: Conversation; candidateId: string; channel: string; language: string; effects: TurnEffects }

const nullableStr = (max = 300) => z.string().max(max).nullable().optional();

const schemas = {
  search_knowledge: z.object({
    query: z.string().min(1).max(500),
    category: z.enum(KB_CATEGORIES).nullable().optional(),
  }),
  update_candidate_profile: z.object({
    full_name: nullableStr(120),
    age_or_eligibility_status: z.enum(["declared_18_plus", "declared_under_18", "needs_review"]).nullable().optional(),
    education_level: nullableStr(),
    employment_status: nullableStr(),
    location: nullableStr(),
    work_type: z.enum(["full_time", "part_time", "undecided"]).nullable().optional(),
    insurance_experience: nullableStr(),
    motivation: nullableStr(500),
    main_needs: nullableStr(500),
    top_concerns: z.array(z.string().max(120)).max(6).nullable().optional(),
    exam_intent: z.enum(["yes", "no", "later", "unknown"]).nullable().optional(),
    interest_level: z.enum(["low", "medium", "high", "unknown"]).nullable().optional(),
    preferred_interview_time: nullableStr(200),
    ai_summary: nullableStr(1200),
  }),
  get_interview_slots: z.object({ from_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional() }),
  request_interview: z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), time: z.string().regex(/^\d{2}:\d{2}$/) }),
  request_human_handoff: z.object({ reason: z.string().min(1).max(300) }),
  report_knowledge_gap: z.object({ question: z.string().min(1).max(500) }),
  set_recruitment_stage: z.object({ stage: z.enum(AI_ALLOWED_STAGES as [Stage, ...Stage[]]), reason: z.string().max(300) }),
};
export type ToolName = keyof typeof schemas;

const json = (s: z.ZodTypeAny) => {
  const j = z.toJSONSchema(s) as Record<string, unknown>;
  delete j.$schema;
  return j as Anthropic.Tool.InputSchema;
};

/** Tool definitions sent to Claude (deterministic order keeps the prompt cache warm). */
export const TOOL_DEFS: Anthropic.Tool[] = [
  { name: "search_knowledge", description: "Search the office's APPROVED knowledge base (company, office, full-time, part-time, commission, renewal commission, part-time rewards, ranks, promotion, training, licensing, FAQ, interview process). Always call this before stating any fact about Cathay, pay, rewards, ranks, training or licensing. Returns passages with their document title and version; if nothing relevant is returned the information is NOT available and you must say so.", input_schema: json(schemas.search_knowledge) },
  { name: "update_candidate_profile", description: "Save what the candidate has told you (only fields they actually stated). Never invent values. Contact details (phone, e-mail) are captured automatically by the system — do not pass them. Update ai_summary with a 2–4 sentence recruiter-facing summary whenever you learn something important.", input_schema: json(schemas.update_candidate_profile) },
  { name: "get_interview_slots", description: "List free interview slots (office time, Asia/Ho_Chi_Minh). Offer at most 3–4 options.", input_schema: json(schemas.get_interview_slots) },
  { name: "request_interview", description: "Submit an interview REQUEST for a slot the candidate chose. The request is pending until Allen confirms it — tell the candidate exactly that; never say it is confirmed.", input_schema: json(schemas.request_interview) },
  { name: "request_human_handoff", description: "Hand the conversation to Allen (the office manager). Use when the candidate asks for a person, is upset, asks something sensitive or that needs a decision (e.g. final eligibility, contract terms), or when the knowledge base conflicts. After calling it, stop answering the topic.", input_schema: json(schemas.request_human_handoff) },
  { name: "report_knowledge_gap", description: "Record a question you could not answer from approved documents so Allen can answer it and add a document.", input_schema: json(schemas.report_knowledge_gap) },
  { name: "set_recruitment_stage", description: "Move the candidate forward in the pipeline when it is clearly true: ai_engaged, interested (clearly wants to join / learn next steps), follow_up_later (asked to be contacted later), not_interested (clearly declined). You cannot hire, disqualify or record a licence.", input_schema: json(schemas.set_recruitment_stage) },
];

/** Executes one tool call with validated input. Returns the JSON string given back to the model. */
export async function runTool(env: ToolEnv, name: string, rawInput: unknown): Promise<{ content: string; isError?: boolean }> {
  const schema = (schemas as Record<string, z.ZodTypeAny>)[name];
  if (!schema) return { content: `unknown tool ${name}`, isError: true };
  const parsed = schema.safeParse(rawInput);
  if (!parsed.success) return { content: `INVALID_INPUT: ${parsed.error.message.slice(0, 500)}`, isError: true };
  const input = parsed.data as any;
  const { ctx, candidateId, effects } = env;
  env.effects.intents.push(name);

  switch (name as ToolName) {
    case "search_knowledge": {
      const { hits, conflicts } = await searchKnowledge(ctx, input.query, { language: env.language, category: input.category ?? undefined });
      for (const h of hits) if (!effects.knowledgeRefs.some((r) => r.documentId === h.document_id)) effects.knowledgeRefs.push({ documentId: h.document_id, title: h.title, version: h.version });
      if (conflicts.length) {
        await notify(ctx, "knowledge_conflict", candidateId, { topics: conflicts, question: input.query });
      }
      const policyAsked = input.category && POLICY_CATEGORIES.has(input.category);
      return {
        content: JSON.stringify({
          results: hits.map((h) => ({ document: h.title, version: h.version, category: h.category, language: h.language, text: h.content })),
          conflicting_topics_withheld: conflicts,
          note: conflicts.length
            ? "Approved documents disagree on this topic. Do NOT answer it; tell the candidate Allen will confirm, and call request_human_handoff if they need it now."
            : hits.length ? "Answer only from these passages. Translate faithfully if the candidate's language differs." :
              policyAsked ? "No approved document covers this policy. Say you don't have the official information yet and call report_knowledge_gap." : "Nothing relevant found.",
        }),
      };
    }
    case "update_candidate_profile": {
      const before = await getCandidate(ctx.db, candidateId);
      const patch = Object.fromEntries(Object.entries(input).filter(([, v]) => v !== null && v !== undefined));
      const after = await updateCandidate(ctx, candidateId, patch, "ai", AI_PROFILE_FIELDS);
      if (input.ai_summary) await ctx.db.query(`UPDATE conversations SET ai_summary=$2 WHERE id=$1`, [env.conversation.id, input.ai_summary]);
      queueEvents(before, after, effects);
      return { content: JSON.stringify({ saved: Object.keys(patch) }) };
    }
    case "get_interview_slots": {
      const slots = await availableSlots(ctx, input.from_date ?? undefined, 8);
      return { content: JSON.stringify({ timezone: "Asia/Ho_Chi_Minh", slots }) };
    }
    case "request_interview": {
      const r = await requestInterview(ctx, candidateId, input.date, input.time, env.channel, "ai");
      if (r.ok) effects.events.push("interview_requested");
      return { content: JSON.stringify(r.ok
        ? { status: "requested_pending_confirmation", message: "Request recorded. Allen must confirm it; the candidate will be told when it is confirmed." }
        : r), isError: !r.ok };
    }
    case "request_human_handoff": {
      await requestHuman(ctx, env.conversation, input.reason, "ai");
      effects.handoff = true;
      await notify(ctx, "human_help_required", candidateId, { reason: input.reason });
      return { content: JSON.stringify({ status: "handed_off", instruction: "Tell the candidate Allen will reply personally; do not continue answering." }) };
    }
    case "report_knowledge_gap": {
      await notify(ctx, "knowledge_gap", candidateId, { question: input.question });
      await audit(ctx.db, { officeId: ctx.office.id, candidateId, action: "knowledge_gap", actor: "ai", details: { question: input.question } });
      return { content: JSON.stringify({ status: "recorded" }) };
    }
    case "set_recruitment_stage": {
      const c = await getCandidate(ctx.db, candidateId);
      if (!c) return { content: "candidate not found", isError: true };
      const target = input.stage as Stage;
      // The AI may move forward (or to a side stage) but never backwards past a manager decision.
      if (stageRank(target) !== -1 && stageRank(target) < stageRank(c.recruitment_stage)) {
        return { content: JSON.stringify({ status: "unchanged", reason: "candidate is already further in the pipeline" }) };
      }
      if (["license_obtained", "onboarding", "joined", "exam_preparation", "interview_completed"].includes(c.recruitment_stage) && stageRank(target) === -1) {
        return { content: JSON.stringify({ status: "unchanged", reason: "manager-managed stage" }) };
      }
      await setStage(ctx, candidateId, target, "ai", input.reason);
      if (target === "interested") effects.events.push("high_interest");
      return { content: JSON.stringify({ status: "updated", stage: target }) };
    }
  }
  return { content: "unhandled", isError: true };
}

function queueEvents(before: Candidate | null, after: Candidate, effects: TurnEffects) {
  if (!before) return;
  if (before.work_type !== after.work_type) {
    if (after.work_type === "full_time") effects.events.push("work_type_full_time");
    if (after.work_type === "part_time") effects.events.push("work_type_part_time");
  }
  if (before.exam_intent !== "yes" && after.exam_intent === "yes") effects.events.push("exam_intent_yes");
  if (before.interest_level !== "high" && after.interest_level === "high") effects.events.push("high_interest");
}

export async function flushEvents(env: ToolEnv) {
  for (const e of [...new Set(env.effects.events)]) await emit(env.ctx, e, env.candidateId);
}
