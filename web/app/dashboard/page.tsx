import type { Metadata } from "next";
import Link from "next/link";
import { Clapperboard, Coins, FolderOpen, Layers, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { StatusBadge } from "@/components/status-badge";
import { DbNotice } from "@/components/db-notice";
import { getOverview } from "@/lib/data";

export const metadata: Metadata = { title: "Ringkasan — Studio Klip" };

export default async function DashboardPage() {
  const o = await getOverview();
  const aktif = o.projects.filter(p => p.status !== "Selesai").length;
  const totalKlip = o.projects.reduce((a, p) => a + p.klip, 0);
  const cards = [
    { label: "Sisa kredit", value: o.kredit, icon: Coins, note: "saldo saat ini" },
    { label: "Total proyek", value: o.projects.length, icon: Layers, note: "semua waktu" },
    { label: "Proyek aktif", value: aktif, icon: FolderOpen, note: "belum selesai" },
    { label: "Total klip", value: totalKlip, icon: Clapperboard, note: "dari semua proyek" },
  ];
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold">Ringkasan</h1><p className="text-sm text-muted-foreground">{o.email ? `Masuk sebagai ${o.email}` : "Pantau proyek dan kredit kamu."}</p></div>
        <Button asChild><Link href="/dashboard/klip-baru"><Plus />Klip baru</Link></Button>
      </div>
      <DbNotice live={o.live} error={o.error} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(({ label, value, icon: Icon, note }) => (
          <Card key={label}>
            <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
              <span className="text-sm text-muted-foreground">{label}</span><Icon className="size-4 text-primary" />
            </CardHeader>
            <CardContent><p className="text-3xl font-bold tabular-nums">{value}</p><p className="text-xs text-muted-foreground">{note}</p></CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between space-y-0"><CardTitle>Proyek terbaru</CardTitle><Button asChild variant="ghost" size="sm"><Link href="/dashboard/proyek">Lihat semua</Link></Button></CardHeader>
          <CardContent className="px-0">
            {o.projects.length ? (
              <Table>
                <THead><TR><TH>Judul</TH><TH>Durasi</TH><TH>Klip</TH><TH>Status</TH></TR></THead>
                <TBody>
                  {o.projects.slice(0, 4).map(p => (
                    <TR key={p.id}><TD className="font-medium">{p.judul}</TD><TD>{p.durasi}</TD><TD>{p.klip}</TD><TD><StatusBadge status={p.status} /></TD></TR>
                  ))}
                </TBody>
              </Table>
            ) : <p className="px-5 text-sm text-muted-foreground">Belum ada proyek. Mulai dari “Klip baru”.</p>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Aktivitas</CardTitle></CardHeader>
          <CardContent>
            {o.activity.length ? (
              <ul className="space-y-3 text-sm">
                {o.activity.map(a => (
                  <li key={a.teks} className="border-l-2 border-border pl-3"><span className="mr-2 text-xs text-muted-foreground">{a.jam}</span>{a.teks}</li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted-foreground">Belum ada aktivitas.</p>}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
