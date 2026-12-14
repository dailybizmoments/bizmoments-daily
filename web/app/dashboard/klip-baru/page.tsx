import type { Metadata } from "next";
import { requireSession } from "@/lib/data";
import { KlipForm } from "./klip-form";

export const metadata: Metadata = { title: "Klip baru — Studio Klip" };

export default async function KlipBaruPage() {
  const { live } = await requireSession();
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div><h1 className="text-2xl font-bold">Klip baru</h1><p className="text-sm text-muted-foreground">Tempel transkrip bertimestamp, lalu AI memilih momen terbaik.{live && " Setiap pencarian memakai 1 kredit."}</p></div>
      <KlipForm live={live} />
    </div>
  );
}
