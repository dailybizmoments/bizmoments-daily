import { hasSupabase } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const BIAYA = 1; // kredit per jalannya agen (sementara)
export type Sb = Awaited<ReturnType<typeof createClient>>;
export const apiErr = (message: string, status: number) => Response.json({ error: message }, { status });

// Autentikasi + cek kredit. Login Supabase jika aktif; jika tidak, kunci akses bersama (mode demo).
export async function guard(req: Request): Promise<{ res: Response } | { sb: Sb | null }> {
  if (!process.env.ANTHROPIC_API_KEY) return { res: apiErr("Server belum dikonfigurasi (ANTHROPIC_API_KEY).", 503) };
  if (!hasSupabase) {
    const access = process.env.APP_ACCESS_KEY;
    if (!access) return { res: apiErr("Server belum dikonfigurasi (APP_ACCESS_KEY).", 503) };
    if (req.headers.get("x-access-key") !== access) return { res: apiErr("Kunci akses salah.", 401) };
    return { sb: null };
  }
  const sb = await createClient();
  const { data } = await sb.auth.getUser();
  if (!data.user) return { res: apiErr("Silakan masuk dulu.", 401) };
  const { data: profil, error } = await sb.from("profiles").select("kredit").eq("id", data.user.id).maybeSingle();
  if (error) return { res: apiErr("Database belum siap. Jalankan supabase/schema.sql.", 503) };
  if (!profil || profil.kredit < BIAYA) return { res: apiErr("Kredit habis.", 402) };
  return { sb };
}

// Kredit dipotong hanya setelah AI berhasil menyelesaikan jawaban.
export async function charge(sb: Sb | null, keterangan: string) {
  if (!sb) return;
  try { await sb.rpc("pakai_kredit", { p_jumlah: BIAYA, p_ket: keterangan }); } catch { /* dicatat di log server */ }
}

// Hanya autentikasi (tanpa kunci Claude / kredit): dipakai jalur "Claude Pro otomatis" yang memicu tugas terjadwal.
// Wajib login (Supabase) atau kunci akses (mode demo) supaya orang asing tidak bisa menghabiskan jatah Pro pemilik.
export async function guardAkses(req: Request): Promise<{ res: Response } | { ok: true }> {
  if (!hasSupabase) {
    const access = process.env.APP_ACCESS_KEY;
    if (!access) return { res: apiErr("Server belum dikonfigurasi (APP_ACCESS_KEY).", 503) };
    if (req.headers.get("x-access-key") !== access) return { res: apiErr("Kunci akses salah.", 401) };
    return { ok: true };
  }
  const sb = await createClient();
  const { data } = await sb.auth.getUser();
  if (!data.user) return { res: apiErr("Silakan masuk dulu.", 401) };
  return { ok: true };
}
