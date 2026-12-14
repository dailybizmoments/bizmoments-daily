"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, Coins, FolderOpen, LayoutDashboard, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/logo";
import { SignOutButton } from "@/components/sign-out-button";

const NAV = [
  { href: "/dashboard", label: "Ringkasan", icon: LayoutDashboard },
  { href: "/dashboard/kantor", label: "Kantor", icon: Building2 },
  { href: "/dashboard/proyek", label: "Proyek", icon: FolderOpen },
  { href: "/dashboard/klip-baru", label: "Klip baru", icon: Plus },
  { href: "/dashboard/kredit", label: "Kredit", icon: Coins },
];

export function Sidebar({ live }: { live: boolean }) {
  const path = usePathname();
  return (
    <>
      <aside className="hidden w-60 shrink-0 flex-col border-r bg-card/40 p-4 md:flex">
        <div className="mb-6 px-2"><Logo href="/dashboard" /></div>
        <nav className="space-y-1">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = href === "/dashboard" ? path === href : path.startsWith(href);
            return (
              <Link key={href} href={href} className={cn("flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors hover:bg-muted", active ? "bg-muted font-medium text-foreground" : "text-muted-foreground")}>
                <Icon className="size-4" />{label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto space-y-2">
          {live ? <SignOutButton /> : <p className="px-2 text-xs text-muted-foreground">Mode demo · data contoh</p>}
        </div>
      </aside>

      <nav className="fixed inset-x-0 bottom-0 z-20 flex justify-around border-t bg-background/95 py-2 backdrop-blur md:hidden">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = href === "/dashboard" ? path === href : path.startsWith(href);
          return (
            <Link key={href} href={href} className={cn("flex flex-col items-center gap-0.5 px-3 text-[11px]", active ? "text-primary" : "text-muted-foreground")}>
              <Icon className="size-5" />{label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
