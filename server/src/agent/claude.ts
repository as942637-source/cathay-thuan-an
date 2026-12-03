import Anthropic from "@anthropic-ai/sdk";
import { config } from "../lib/config.js";
import { SYSTEM_PROMPT } from "./prompt.js";
import { TOOL_DEFS, runTool, type ToolEnv } from "./tools.js";
import type { Message } from "../services/conversations.js";

let client: Anthropic | null = null;
const getClient = () => (client ??= new Anthropic({ apiKey: config.anthropicApiKey || undefined, maxRetries: 2, timeout: 60_000 }));

export interface AgentReply { text: string; stopReason: string; refused?: boolean; usage?: Record<string, unknown> }

const MAX_ITERATIONS = 6;

/**
 * Builds the history from stored messages. Only the PII-masked copy of candidate messages is sent.
 * Earlier turns are replayed as plain text (no thinking blocks), which keeps every request valid under
 * the "preserved thinking" history check; within the current turn the assistant content is passed back
 * verbatim.
 */
function buildHistory(history: Message[]): Anthropic.Beta.BetaMessageParam[] {
  const out: Anthropic.Beta.BetaMessageParam[] = [];
  for (const m of history) {
    if (m.role === "system") continue;
    if (m.role === "candidate") out.push({ role: "user", content: m.content_redacted ?? "[message]" });
    else if (m.role === "ai") out.push({ role: "assistant", content: m.content });
    else if (m.role === "manager") out.push({ role: "assistant", content: `(Written by Allen, the office manager, not by you:) ${m.content}` });
  }
  while (out.length && out[0].role !== "user") out.shift();
  return out;
}

export async function runClaudeAgent(env: ToolEnv, history: Message[], turnContext: string): Promise<AgentReply> {
  const messages: Anthropic.Beta.BetaMessageParam[] = buildHistory(history);
  if (!messages.length || messages[messages.length - 1].role !== "user") throw new Error("history must end with the candidate message");
  // Per-turn facts with operator authority, appended after the newest user message (keeps the cached prefix intact).
  messages.push({ role: "system", content: turnContext } as unknown as Anthropic.Beta.BetaMessageParam);

  for (let i = 0; i < MAX_ITERATIONS; i++) {
    const response = await getClient().beta.messages.create({
      model: config.anthropicModel,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: config.anthropicEffort },
      cache_control: { type: "ephemeral" },
      system: SYSTEM_PROMPT,
      tools: TOOL_DEFS as unknown as Anthropic.Beta.BetaTool[],
      messages,
    } as Anthropic.Beta.MessageCreateParamsNonStreaming);

    if (response.stop_reason === "refusal") return { text: "", stopReason: "refusal", refused: true };
    if (response.stop_reason === "pause_turn") { messages.push({ role: "assistant", content: response.content }); continue; }

    const toolUses = response.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
    if (response.stop_reason !== "tool_use" || !toolUses.length) {
      const text = response.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text").map((b) => b.text).join("\n").trim();
      return { text, stopReason: response.stop_reason ?? "end_turn", usage: response.usage as unknown as Record<string, unknown> };
    }
    messages.push({ role: "assistant", content: response.content });
    // All results of one assistant turn go back in ONE user message.
    const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
    for (const tu of toolUses) {
      let r: { content: string; isError?: boolean };
      try { r = await runTool(env, tu.name, tu.input); } catch (e: any) { r = { content: `tool failed: ${e.message}`, isError: true }; }
      results.push({ type: "tool_result", tool_use_id: tu.id, content: r.content, ...(r.isError ? { is_error: true } : {}) });
    }
    messages.push({ role: "user", content: results });
    if (env.effects.handoff) {
      // Let the model write its one handoff sentence, then stop.
      continue;
    }
  }
  return { text: "", stopReason: "max_iterations" };
}

export function isAnthropicError(e: unknown): e is InstanceType<typeof Anthropic.APIError> {
  return e instanceof Anthropic.APIError;
}
