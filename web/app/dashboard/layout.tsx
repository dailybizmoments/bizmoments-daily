import { Suspense } from "react";
import { Sidebar } from "@/components/sidebar";
import { hasSupabase } from "@/lib/supabase/config";

export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <div className="flex min-h-screen">
      <Sidebar live={hasSupabase} />
      <main className="min-w-0 flex-1 px-4 pb-24 pt-6 md:px-8 md:pb-10">
        {/* Halaman membaca sesi login (cookie), jadi harus di dalam Suspense. */}
        <Suspense fallback={<p className="text-sm text-muted-foreground">Memuat…</p>}>{children}</Suspense>
      </main>
    </div>
  );
}
