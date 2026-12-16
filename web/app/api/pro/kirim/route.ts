import { agentById } from "@/lib/agents";
import { apiErr, guardAkses } from "@/lib/ai-guard";
import { budgetOf } from "@/lib/token-budget";

// Memicu tugas terjadwal Claude Code milik pemilik (memakai jatah Claude Pro, bukan API key Console).
// ROUTINE_FIRE_URL dan ROUTINE_TOKEN hanya ada di environment server Vercel.
const dipakai: number[] = []; // pembatas sederhana per instans: maks 20 pemicu per jam
export async function POST(req: Request) {
  const g = await guardAkses(req);
  if ("res" in g) return g.res;
  const url = process.env.ROUTINE_FIRE_URL, token = process.env.ROUTINE_TOKEN;
  if (!url || !token) return apiErr("Jalur Claude Pro otomatis belum dikonfigurasi di server.", 503);

  let body: { agentId?: unknown; input?: unknown };
  try { body = await req.json(); } catch { return apiErr("JSON tidak valid.", 400); }
  const agent = typeof body.agentId === "string" ? agentById(body.agentId) : undefined;
  const input = typeof body.input === "string" ? body.input.trim() : "";
  if (!agent) return apiErr("Agen tidak dikenal.", 400);
  if (!input) return apiErr("Bahan untuk agen wajib diisi.", 400);
  const maks = budgetOf(agent.id).maxInputChars;
  if (input.length > maks) return apiErr(`Bahan untuk ${agent.name} terlalu panjang (maks ${maks.toLocaleString("id-ID")} karakter).`, 413);

  const sekarang = Date.now();
  while (dipakai.length && sekarang - dipakai[0] > 3600_000) dipakai.shift();
  if (dipakai.length >= 20) return apiErr("Terlalu banyak tugas dalam satu jam. Coba lagi nanti.", 429);
  dipakai.push(sekarang);

  const job = crypto.randomUUID();
  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "anthropic-beta": "experimental-cc-routine-2026-04-01", "anthropic-version": "2023-06-01", "Content-Type": "application/json" },
    body: JSON.stringify({ text: JSON.stringify({ job, agent: agent.id, bahan: input }) }),
  }).catch(() => null);
  if (!res || !res.ok) return apiErr("Gagal memicu Claude Pro (" + (res?.status ?? "jaringan") + "). Periksa ROUTINE_FIRE_URL dan ROUTINE_TOKEN.", 502);
  const d = await res.json().catch(() => ({})) as { claude_code_session_url?: string };
  return Response.json({ job, sesi: d.claude_code_session_url ?? null });
}
