import type { Metadata } from "next";
import { Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { DbNotice } from "@/components/db-notice";
import { getOverview } from "@/lib/data";
import { PACKS } from "@/lib/mock";
import { cn, rupiah } from "@/lib/utils";

export const metadata: Metadata = { title: "Kredit — Studio Klip" };

export default async function KreditPage() {
  const o = await getOverview();
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <DbNotice live={o.live} error={o.error} />
      <div><h1 className="text-2xl font-bold">Kredit</h1><p className="text-sm text-muted-foreground">1 kredit = 1 menit video sumber. Tanpa langganan, kredit tidak hangus.</p></div>

      <Card>
        <CardHeader><CardDescription>Saldo kamu</CardDescription><CardTitle className="text-4xl tabular-nums">{o.kredit} kredit</CardTitle></CardHeader>
        <CardContent><Progress value={Math.min(100, (o.kredit / 200) * 100)} /><p className="mt-2 text-xs text-muted-foreground">dibanding paket 200 kredit</p></CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        {PACKS.map(p => (
          <Card key={p.id} className={cn(p.unggulan && "border-primary")}>
            <CardHeader>
              <div className="flex items-center justify-between"><CardTitle>{p.nama}</CardTitle>{p.unggulan && <Badge>Populer</Badge>}</div>
              <p className="text-2xl font-bold">{rupiah(p.harga)}</p><CardDescription>{p.catatan}</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="mb-4 flex items-center gap-2 text-sm"><Check className="size-4 text-success" />{p.kredit} kredit</p>
              <Button className="w-full" variant={p.unggulan ? "default" : "secondary"} disabled>Beli (segera hadir)</Button>
            </CardContent>
          </Card>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">Pembayaran (Midtrans/Xendit) belum tersambung. Harga hanya contoh.</p>

      <Card>
        <CardHeader><CardTitle>Riwayat</CardTitle></CardHeader>
        <CardContent className="px-0">
          <Table>
            <THead><TR><TH>Tanggal</TH><TH>Keterangan</TH><TH className="text-right">Kredit</TH></TR></THead>
            <TBody>
              {o.ledger.map(r => (
                <TR key={r.tanggal + r.ket}>
                  <TD className="whitespace-nowrap text-muted-foreground">{r.tanggal}</TD><TD>{r.ket}</TD>
                  <TD className={cn("text-right tabular-nums", r.jumlah > 0 ? "text-success" : "")}>{r.jumlah > 0 ? "+" : ""}{r.jumlah}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
