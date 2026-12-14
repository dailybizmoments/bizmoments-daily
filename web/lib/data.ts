import { redirect } from "next/navigation";
import { hasSupabase } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { ACTIVITY, PROJECTS, RIWAYAT_KREDIT, type Status } from "@/lib/mock";

export type Project = { id: string; judul: string; sumber: string; durasi: string; klip: number; status: Status; tanggal: string };
export type LedgerRow = { tanggal: string; ket: string; jumlah: number };
export type Overview = {
  live: boolean; email: string | null; kredit: number;
  projects: Project[]; ledger: LedgerRow[]; activity: { jam: string; teks: string }[];
  error?: string;
};

const tgl = (iso: string) => new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });

// Wajib login saat Supabase aktif. Mode demo: selalu lolos.
export async function requireSession() {
  if (!hasSupabase) return { live: false as const, email: null, userId: null };
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  return { live: true as const, email: data.user.email ?? null, userId: data.user.id };
}

export async function getOverview(): Promise<Overview> {
  const s = await requireSession();
  if (!s.live) {
    return { live: false, email: null, kredit: 138, projects: PROJECTS, ledger: RIWAYAT_KREDIT, activity: ACTIVITY };
  }
  const supabase = await createClient();
  const [profile, projects, ledger] = await Promise.all([
    supabase.from("profiles").select("kredit").eq("id", s.userId).maybeSingle(),
    supabase.from("projects").select("id,judul,sumber,durasi_menit,jumlah_klip,status,created_at").order("created_at", { ascending: false }).limit(50),
    supabase.from("credit_ledger").select("created_at,keterangan,jumlah").order("created_at", { ascending: false }).limit(20),
  ]);
  const failed = profile.error || projects.error || ledger.error;
  const rows = (projects.data ?? []).map(p => ({
    id: p.id as string, judul: p.judul as string, sumber: p.sumber as string,
    durasi: p.durasi_menit ? `${p.durasi_menit} mnt` : "—", klip: p.jumlah_klip as number,
    status: p.status as Status, tanggal: tgl(p.created_at as string),
  }));
  return {
    live: true, email: s.email, kredit: (profile.data?.kredit as number | undefined) ?? 0, projects: rows,
    ledger: (ledger.data ?? []).map(l => ({ tanggal: tgl(l.created_at as string), ket: l.keterangan as string, jumlah: l.jumlah as number })),
    activity: rows.slice(0, 4).map(p => ({ jam: p.tanggal, teks: `Proyek “${p.judul}” — ${p.status.toLowerCase()}` })),
    error: failed ? "Tabel database belum siap. Jalankan web/supabase/schema.sql di Supabase SQL Editor." : undefined,
  };
}
