import type { Metadata } from "next";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { hasSupabase } from "@/lib/supabase/config";
import { OfficeGame } from "@/components/office/office-game";

export const metadata: Metadata = { title: "Kantor 3D — Studio Klip" };

// Kantor terbuka untuk umum (tanpa login). Hanya memberi tugas ke AI yang butuh login.
async function Gate({ searchParams }: { searchParams: Promise<{ agen?: string | string[] }> }) {
  const sp = await searchParams; const agen = typeof sp.agen === "string" ? sp.agen : undefined;
  let live = false, anon = false;
  if (hasSupabase) {
    const { data } = await (await createClient()).auth.getUser();
    live = Boolean(data.user); anon = !data.user;
  }
  return <OfficeGame live={live || anon} anon={anon} initialAgent={agen} />;
}

export default function KantorPage({ searchParams }: { searchParams: Promise<{ agen?: string | string[] }> }) {
  return (
    <Suspense fallback={<div className="fixed inset-0 grid place-items-center bg-[#0c1116] text-sm text-muted-foreground">Membuka kantor…</div>}>
      <Gate searchParams={searchParams} />
    </Suspense>
  );
}
