import type { Metadata } from "next";
import { requireSession } from "@/lib/data";
import { KantorClient } from "@/components/kantor/kantor-client";

export const metadata: Metadata = { title: "Kantor — Studio Klip" };

export default async function KantorPage() {
  const { live } = await requireSession();
  return <KantorClient live={live} />;
}
