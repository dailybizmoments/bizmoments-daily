import { apiErr } from "@/lib/ai-guard";

// Membaca hasil agen yang ditulis tugas terjadwal ke repo publik (hasil/web/<job>.md).
const REPO = process.env.RESULT_REPO ?? "dailybizmoments/bizmoments-daily";
const BRANCH = process.env.RESULT_BRANCH ?? "claude/repository-structure-audit-sjsrdx";
export async function GET(req: Request) {
  const job = new URL(req.url).searchParams.get("job") ?? "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(job)) return apiErr("ID tugas tidak valid.", 400);
  const r = await fetch(`https://api.github.com/repos/${REPO}/contents/hasil/web/${job}.md?ref=${encodeURIComponent(BRANCH)}`, { headers: { Accept: "application/vnd.github.raw+json", "User-Agent": "studio-klip" }, cache: "no-store" }).catch(() => null);
  if (!r) return apiErr("Gagal menghubungi GitHub.", 502);
  if (r.status === 404) return Response.json({ siap: false });
  if (!r.ok) return apiErr("GitHub membalas " + r.status + ".", 502);
  return Response.json({ siap: true, teks: await r.text() });
}
