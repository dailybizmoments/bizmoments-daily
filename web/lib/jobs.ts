"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { hasSupabase } from "@/lib/supabase/config";
import { useStored } from "@/lib/use-stored";

// Antrian pekerjaan klip. Tahap: 0 Brief, 1 Persetujuan (gerbang 1), 2 Produksi, 3 Cek akhir (gerbang 2), 4 Siap posting.
export type Status = "berjalan" | "menunggu" | "jeda" | "batal" | "gagal" | "selesai";
export type LogItem = { t: number; teks: string };
export type Klip = { no: number; mulai: number; selesai: number; durasi: number; kutipan: string; alasan: string };
export type Hasil = { no: number; path: string; ukuran: number; durasi: number; kutipan?: string };
export type Job = { id: string; nama: string; sumber: string; aturan: string; jumlah: number; tahap: number; status: Status; dibuat: number; log: LogItem[]; usulan: Klip[]; hasil: Hasil[] };
export type Aksi = "jeda" | "lanjut" | "batal" | "maju" | "setujui" | "revisi" | "tolak" | "ulangi";

export const TAHAP = ["Brief", "Persetujuan", "Produksi", "Cek akhir", "Siap posting"];
export const GERBANG = [1, 3];
export const aktif = (j: Job) => j.status !== "batal";

// Aturan perpindahan tahap (murni, dipakai lokal dan ke database). Mengembalikan null jika aksi tidak berlaku.
export function terapkan(j: Job, aksi: Aksi): { tahap: number; status: Status; teks: string } | null {
  const gerbang = GERBANG.includes(j.tahap) && j.status === "menunggu";
  const hidup = j.status === "berjalan" || j.status === "menunggu";
  switch (aksi) {
    case "jeda": return hidup ? { tahap: j.tahap, status: "jeda", teks: "Dijeda oleh Owner." } : null;
    case "lanjut": return j.status === "jeda" ? { tahap: j.tahap, status: GERBANG.includes(j.tahap) ? "menunggu" : "berjalan", teks: "Dilanjutkan oleh Owner." } : null;
    case "ulangi": return j.status === "gagal" ? { tahap: 0, status: "berjalan", teks: "Diulangi oleh Owner dari tahap Brief." } : null;
    case "batal": return hidup || j.status === "jeda" || j.status === "gagal" ? { tahap: j.tahap, status: "batal", teks: "Dibatalkan oleh Owner." } : null;
    case "tolak": return gerbang ? { tahap: j.tahap, status: "batal", teks: `Ditolak di tahap ${TAHAP[j.tahap]}.` } : null;
    case "revisi": return gerbang ? { tahap: j.tahap - 1, status: "berjalan", teks: `Diminta revisi, kembali ke ${TAHAP[j.tahap - 1]}.` } : null;
    case "setujui": return gerbang ? (j.tahap === 3 ? { tahap: 4, status: "selesai", teks: "Disetujui. Klip siap posting." } : { tahap: j.tahap + 1, status: "berjalan", teks: `Disetujui. Lanjut ke ${TAHAP[j.tahap + 1]}.` }) : null;
    case "maju": return j.status === "berjalan" && j.tahap < 4 && !GERBANG.includes(j.tahap) ? { tahap: j.tahap + 1, status: "menunggu", teks: `Selesai ${TAHAP[j.tahap]}, menunggu keputusan Owner.` } : null;
  }
}

type Row = { id: string; nama: string; sumber: string; aturan: string | null; jumlah: number; tahap: number; status: Status; dibuat: string; usulan?: Klip[] | null; hasil?: Hasil[] | null; pekerjaan_log?: { waktu: string; teks: string }[] };
const dariRow = (r: Row): Job => ({ id: r.id, nama: r.nama, sumber: r.sumber, aturan: r.aturan ?? "", jumlah: r.jumlah, tahap: r.tahap, status: r.status, dibuat: Date.parse(r.dibuat), usulan: Array.isArray(r.usulan) ? r.usulan : [], hasil: Array.isArray(r.hasil) ? r.hasil : [], log: (r.pekerjaan_log ?? []).map(l => ({ t: Date.parse(l.waktu), teks: l.teks })).sort((a, b) => a.t - b.t) });
const NO_JOBS: Job[] = [];

// Pekerjaan tersimpan di akun (Supabase) jika sudah login dan tabelnya ada; selain itu di perangkat ini.
export function useJobs(anon: boolean) {
  const [lokal, setLokal] = useStored<Job[]>("kantor.pekerjaan2", NO_JOBS);
  const [db, setDb] = useState<Job[]>([]);
  const [dbOk, setDbOk] = useState(false);
  const [dbNote, setDbNote] = useState("");
  const sb = useRef<ReturnType<typeof createClient> | null>(null);
  const pakaiDb = hasSupabase && !anon && dbOk;

  const muat = useCallback(async () => {
    if (!hasSupabase || anon) return;
    sb.current ??= createClient();
    const { data, error } = await sb.current.from("pekerjaan").select("*, pekerjaan_log(waktu, teks)").order("dibuat", { ascending: false }).limit(50);
    if (error) { setDbOk(false); setDbNote("Tabel pekerjaan belum siap di database, jadi disimpan di perangkat ini. Jalankan supabase/pekerjaan.sql."); return; }
    setDb((data as Row[]).map(dariRow)); setDbOk(true); setDbNote("");
  }, [anon]);

  useEffect(() => {
    const first = setTimeout(() => { void muat(); }, 0), id = setInterval(() => { void muat(); }, 15000);
    return () => { clearTimeout(first); clearInterval(id); };
  }, [muat]);

  const jobs = pakaiDb ? db : lokal;

  async function tambah(sumber: string, jumlah: number, aturan: string) {
    let nama = "Video baru"; try { nama = new URL(sumber).hostname.replace(/^www\./, ""); } catch { /* biarkan bawaan */ }
    const teks = "Pekerjaan dibuat. Menunggu pekerja video; jika pekerja belum dijalankan, Owner dapat memajukan tahap secara manual.";
    if (pakaiDb && sb.current) {
      const { data, error } = await sb.current.from("pekerjaan").insert({ nama, sumber, aturan: aturan || null, jumlah }).select("id").single();
      if (error || !data) return false;
      await sb.current.from("pekerjaan_log").insert({ pekerjaan_id: data.id, teks });
      await muat(); return data.id as string;
    }
    const id = "lokal-" + Date.now();
    setLokal([{ id, nama, sumber, aturan, jumlah, tahap: 0, status: "berjalan", dibuat: Date.now(), usulan: [], hasil: [], log: [{ t: Date.now(), teks }] }, ...lokal]);
    return id;
  }

  async function aksi(id: string, a: Aksi) {
    const j = jobs.find(x => x.id === id); if (!j) return;
    const r = terapkan(j, a); if (!r) return;
    if (pakaiDb && sb.current) {
      await sb.current.from("pekerjaan").update({ tahap: r.tahap, status: r.status, diubah: new Date().toISOString(), ...(a === "ulangi" ? { diproses_pada: null } : {}) }).eq("id", id);
      await sb.current.from("pekerjaan_log").insert({ pekerjaan_id: id, teks: r.teks });
      await muat(); return;
    }
    setLokal(lokal.map(x => x.id === id ? { ...x, tahap: r.tahap, status: r.status, log: [...x.log, { t: Date.now(), teks: r.teks }] } : x));
  }

  // Tautan sementara (1 jam) ke klip di bucket privat. Hanya ada bila memakai database.
  const urlKlip = useCallback(async (path: string) => {
    if (!sb.current) return null;
    const { data } = await sb.current.storage.from("klip").createSignedUrl(path, 3600);
    return data?.signedUrl ?? null;
  }, []);

  return { jobs, tambah, aksi, urlKlip, simpanDi: pakaiDb ? "akun" : "perangkat", dbNote };
}
