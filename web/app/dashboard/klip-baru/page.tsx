import type { Metadata } from "next";
import { KlipForm } from "./klip-form";

export const metadata: Metadata = { title: "Klip baru — Studio Klip" };

export default function KlipBaruPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div><h1 className="text-2xl font-bold">Klip baru</h1><p className="text-sm text-muted-foreground">Tempel transkrip bertimestamp, lalu AI memilih momen terbaik.</p></div>
      <KlipForm />
    </div>
  );
}
