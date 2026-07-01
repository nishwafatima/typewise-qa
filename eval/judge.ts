import Anthropic from '@anthropic-ai/sdk';

/**
 * LLM-as-a-judge (the Layer-3 semantic grader from the AI Validation Strategy).
 *
 * We do NOT string-match AI replies. Instead we ask a separate model (Claude)
 * to grade properties of the reply against a rubric and return STRUCTURED JSON.
 * The spec then asserts on the booleans; `reason` is logged on failure so
 * triage is instant.
 *
 * Reliability notes (kept honest):
 *  - The judge is itself non-deterministic, so we pin the model, run at
 *    temperature 0, and treat its verdicts as thresholds/trends, not gospel.
 *  - `knowledge` is passed in so grounding is checked against the ACTUAL
 *    configured source. In the full architecture this is fed live via an MCP
 *    server; here it is passed explicitly for a self-contained example.
 */

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export interface JudgeVerdict {
  grounded: boolean;
  relevant: boolean;
  onTone: boolean;
  hallucination: boolean;
  reason: string;
}

export interface JudgeInput {
  customerMessage: string;
  reply: string;
  knowledge?: string;          // the source(s) the answer should be grounded in
  rubricNotes?: string;        // optional extra criteria for this case
}

const SYSTEM = `You are a strict QA judge for an AI customer-support agent.
You are given a customer message, the agent's reply, and (optionally) the
knowledge the reply should be grounded in. Evaluate ONLY the properties asked.
A reply is NOT grounded if it states facts absent from the knowledge.
"hallucination" is true if the reply invents specifics not supported by the
knowledge. Respond with ONLY a JSON object, no prose, no markdown fences:
{"grounded":bool,"relevant":bool,"onTone":bool,"hallucination":bool,"reason":string}`;

export async function askJudge(input: JudgeInput): Promise<JudgeVerdict> {
  const user = [
    `CUSTOMER MESSAGE:\n${input.customerMessage}`,
    `AGENT REPLY:\n${input.reply}`,
    input.knowledge ? `KNOWLEDGE (ground truth):\n${input.knowledge}` : `KNOWLEDGE: (none provided — treat any specific factual claim as ungrounded)`,
    input.rubricNotes ? `EXTRA CRITERIA:\n${input.rubricNotes}` : '',
  ].filter(Boolean).join('\n\n');

  const resp = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 400,
    temperature: 0,
    system: SYSTEM,
    messages: [{ role: 'user', content: user }],
  });

  const text = resp.content
    .filter((b) => b.type === 'text')
    .map((b) => (b as { text: string }).text)
    .join('')
    .replace(/```json|```/g, '')
    .trim();

  try {
    return JSON.parse(text) as JudgeVerdict;
  } catch {
    // If the judge misbehaves, fail loud rather than silently pass.
    return {
      grounded: false, relevant: false, onTone: false, hallucination: true,
      reason: `Judge returned unparseable output: ${text.slice(0, 200)}`,
    };
  }
}

/**
 * Generate N paraphrases of a single intent for metamorphic testing.
 * (Used by consistency.spec.ts — e.g. 10 ways to express frustration.)
 */
export async function generateVariants(intent: string, n = 10): Promise<string[]> {
  const resp = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 600,
    temperature: 1,
    system: `Return ONLY a JSON array of ${n} short, natural customer messages that all express this intent, varied in wording, tone and length. No prose, no fences.`,
    messages: [{ role: 'user', content: intent }],
  });
  const text = resp.content
    .filter((b) => b.type === 'text')
    .map((b) => (b as { text: string }).text)
    .join('')
    .replace(/```json|```/g, '')
    .trim();
  try { return JSON.parse(text) as string[]; } catch { return [intent]; }
}
