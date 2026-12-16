import type { Metadata } from "next";
import { Overpass } from "next/font/google";
import { Suspense } from "react";
import { DashboardMenu } from "@/components/dashboard/menu";
import { createClient } from "@/lib/supabase/server";
import { hasSupabase } from "@/lib/supabase/config";

const overpass = Overpass({ variable: "--font-overpass", subsets: ["latin"], weight: ["700", "900"] });
export const metadata: Metadata = { title: "Dashboard — Studio Klip" };

// Sesi login yang sama dengan kantor 3D (Supabase). Dashboard terbuka untuk umum; hanya tugas AI yang butuh login.
async function Gate() {
  let anon = false;
  if (hasSupabase) { const { data } = await (await createClient()).auth.getUser(); anon = !data.user; }
  return <DashboardMenu anon={anon} />;
}

export default function DashboardPage() {
  return <div className={overpass.variable}><Suspense fallback={<div style={{ minHeight: "100vh", background: "#15244A" }} />}><Gate /></Suspense></div>;
}
