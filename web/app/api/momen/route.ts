import { streamText } from "ai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { promptMomen } from "@/lib/prompts";

const MAX_INPUT = 60000;
const err = (message: string, status: number) => Response.json({ error: message }, { status });

// Sementara dilindungi kunci akses dari environment. Ganti dengan Supabase Auth + batas kredit per pengguna.
export async function POST(req: Request) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  const access = process.env.APP_ACCESS_KEY;
  if (!apiKey || !access) return err("Server belum dikonfigurasi (ANTHROPIC_API_KEY / APP_ACCESS_KEY).", 503);
  if (req.headers.get("x-access-key") !== access) return err("Kunci akses salah.", 401);

  let body: { transkrip?: unknown; jumlah?: unknown; brief?: unknown };
  try { body = await req.json(); } catch { return err("JSON tidak valid.", 400); }
  const transkrip = typeof body.transkrip === "string" ? body.transkrip.trim() : "";
  const jumlah = Math.min(Math.max(Number(body.jumlah) || 4, 1), 10);
  const brief = typeof body.brief === "string" ? body.brief.slice(0, 500) : "";
  if (!transkrip) return err("Transkrip wajib diisi.", 400);
  if (transkrip.length > MAX_INPUT) return err("Transkrip terlalu panjang.", 413);

  const anthropic = createAnthropic({ apiKey });
  const result = streamText({
    model: anthropic(process.env.CLAUDE_MODEL ?? "claude-sonnet-5-5"),
    system: promptMomen(jumlah, brief),
    prompt: transkrip,
    maxOutputTokens: 3000,
  });
  return result.toTextStreamResponse();
}
