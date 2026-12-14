import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { StatusBadge } from "@/components/status-badge";
import { PROJECTS } from "@/lib/mock";

export const metadata: Metadata = { title: "Proyek — Studio Klip" };

export default function ProyekPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold">Proyek</h1><p className="text-sm text-muted-foreground">Semua video yang kamu proses.</p></div>
        <Button asChild><Link href="/dashboard/klip-baru"><Plus />Klip baru</Link></Button>
      </div>
      <Card>
        <CardContent className="px-0 pt-5">
          <Table>
            <THead><TR><TH>Judul</TH><TH>Sumber</TH><TH>Durasi</TH><TH>Klip</TH><TH>Tanggal</TH><TH>Status</TH></TR></THead>
            <TBody>
              {PROJECTS.map(p => (
                <TR key={p.id}>
                  <TD className="font-medium">{p.judul}</TD><TD>{p.sumber}</TD><TD>{p.durasi}</TD>
                  <TD>{p.klip || "—"}</TD><TD className="text-muted-foreground">{p.tanggal}</TD><TD><StatusBadge status={p.status} /></TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
