import { streamText } from "ai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { agentById } from "@/lib/agents";
import { apiErr, charge, guard } from "@/lib/ai-guard";
import { budgetOf } from "@/lib/token-budget";

const MAX_INPUT = 60000;

// Browser hanya mengirim id agen + bahan. Prompt agen diambil di server, jadi tidak bisa diganti dari luar.
export async function POST(req: Request) {
  const g = await guard(req);
  if ("res" in g) return g.res;

  let body: { agentId?: unknown; input?: unknown };
  try { body = await req.json(); } catch { return apiErr("JSON tidak valid.", 400); }
  const agent = typeof body.agentId === "string" ? agentById(body.agentId) : undefined;
  const input = typeof body.input === "string" ? body.input.trim() : "";
  if (!agent) return apiErr("Agen tidak dikenal.", 400);
  if (!input) return apiErr("Bahan untuk agen wajib diisi.", 400);
  const budget = budgetOf(agent.id);
  if (input.length > Math.min(MAX_INPUT, budget.maxInputChars)) return apiErr(`Bahan untuk ${agent.name} terlalu panjang (maks ${Math.min(MAX_INPUT, budget.maxInputChars).toLocaleString("id-ID")} karakter).`, 413);

  const anthropic = createAnthropic({ apiKey: process.env.ANTHROPIC_API_KEY! });
  const result = streamText({
    model: anthropic(process.env.CLAUDE_MODEL ?? "claude-sonnet-5-5"),
    system: agent.prompt,
    prompt: input,
    maxOutputTokens: budget.maxOutputTokens,
    onFinish: () => charge(g.sb, `Agen ${agent.name}`),
  });
  return result.toTextStreamResponse();
}
