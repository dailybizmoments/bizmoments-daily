"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { ACCOUNTS_DEFAULT, type Account } from "@/lib/agents";
import { useStored } from "@/lib/use-stored";

const COLS: [keyof Account, string][] = [["name", "Akun"], ["platform", "Platform"], ["niche", "Niche"], ["target", "Target"], ["time", "Jam tayang"], ["manager", "Pengelola"], ["health", "Kesehatan"]];

export function AccountsTable() {
  const [accounts, setAccounts] = useStored<Account[]>("kantor.accounts", ACCOUNTS_DEFAULT);
  const edit = (i: number, k: keyof Account, v: string) => setAccounts(accounts.map((a, j) => (j === i ? { ...a, [k]: v } : a)));
  return (
    <div className="space-y-3">
      <Card className="p-0">
        <Table>
          <THead><TR>{COLS.map(([, l]) => <TH key={l}>{l}</TH>)}<TH><span className="sr-only">Hapus</span></TH></TR></THead>
          <TBody>
            {accounts.map((a, i) => (
              <TR key={i}>
                {COLS.map(([k, l]) => <TD key={k} className="min-w-32"><Input aria-label={`${l} akun ${i + 1}`} value={a[k]} onChange={e => edit(i, k, e.target.value)} className="h-8" /></TD>)}
                <TD><Button variant="ghost" size="sm" aria-label="Hapus akun" onClick={() => setAccounts(accounts.filter((_, j) => j !== i))}>×</Button></TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Card>
      <Button variant="secondary" onClick={() => setAccounts([...accounts, { name: "@akun.baru", platform: "Instagram", niche: "", target: "", time: "", manager: "Galih", health: "Normal" }])}>+ Tambah akun</Button>
    </div>
  );
}
