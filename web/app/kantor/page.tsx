import type { Metadata } from "next";
import { Suspense } from "react";
import { requireSession } from "@/lib/data";
import { OfficeGame } from "@/components/office/office-game";

export const metadata: Metadata = { title: "Kantor 3D — Studio Klip" };

async function Gate() {
  const { live } = await requireSession();
  return <OfficeGame live={live} />;
}

export default function KantorPage() {
  return (
    <Suspense fallback={<div className="fixed inset-0 grid place-items-center bg-[#0c1116] text-sm text-muted-foreground">Membuka kantor…</div>}>
      <Gate />
    </Suspense>
  );
}
