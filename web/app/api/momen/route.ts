import { streamText } from "ai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { promptMomen } from "@/lib/prompts";
import { hasSupabase } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

const MAX_INPUT = 60000;
const BIAYA = 1; // kredit per pencarian momen (sementara)
const err = (message: string, status: number) => Response.json({ error: message }, { status });

export async function POST(req: Request) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return err("Server belum dikonfigurasi (ANTHROPIC_API_KEY).", 503);

  // Autentikasi: login Supabase jika aktif; jika belum, pakai kunci akses bersama (mode demo).
  let supabase: Awaited<ReturnType<typeof createClient>> | null = null;
  if (hasSupabase) {
    supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    if (!data.user) return err("Silakan masuk dulu.", 401);
    const { data: profil, error } = await supabase.from("profiles").select("kredit").eq("id", data.user.id).maybeSingle();
    if (error) return err("Database belum siap. Jalankan supabase/schema.sql.", 503);
    if (!profil || profil.kredit < BIAYA) return err("Kredit habis.", 402);
  } else {
    const access = process.env.APP_ACCESS_KEY;
    if (!access) return err("Server belum dikonfigurasi (APP_ACCESS_KEY).", 503);
    if (req.headers.get("x-access-key") !== access) return err("Kunci akses salah.", 401);
  }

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
    // Kredit dipotong hanya jika AI berhasil menyelesaikan jawaban.
    onFinish: async () => {
      if (supabase) { try { await supabase.rpc("pakai_kredit", { p_jumlah: BIAYA, p_ket: "Cari momen klip" }); } catch { /* dicatat di log server */ } }
    },
  });
  return result.toTextStreamResponse();
}
