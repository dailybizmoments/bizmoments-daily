import { streamText } from "ai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { promptMomen } from "@/lib/prompts";
import { apiErr, charge, guard } from "@/lib/ai-guard";

const MAX_INPUT = 60000;

export async function POST(req: Request) {
  const g = await guard(req);
  if ("res" in g) return g.res;

  let body: { transkrip?: unknown; jumlah?: unknown; brief?: unknown };
  try { body = await req.json(); } catch { return apiErr("JSON tidak valid.", 400); }
  const transkrip = typeof body.transkrip === "string" ? body.transkrip.trim() : "";
  const jumlah = Math.min(Math.max(Number(body.jumlah) || 4, 1), 10);
  const brief = typeof body.brief === "string" ? body.brief.slice(0, 500) : "";
  if (!transkrip) return apiErr("Transkrip wajib diisi.", 400);
  if (transkrip.length > MAX_INPUT) return apiErr("Transkrip terlalu panjang.", 413);

  const anthropic = createAnthropic({ apiKey: process.env.ANTHROPIC_API_KEY! });
  const result = streamText({
    model: anthropic(process.env.CLAUDE_MODEL ?? "claude-sonnet-5-5"),
    system: promptMomen(jumlah, brief),
    prompt: transkrip,
    maxOutputTokens: 3000,
    onFinish: () => charge(g.sb, "Cari momen klip"),
  });
  return result.toTextStreamResponse();
}
