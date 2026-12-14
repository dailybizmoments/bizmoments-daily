import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Logo } from "@/components/logo";
import { hasSupabase } from "@/lib/supabase/config";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Masuk — Studio Klip" };

export default function LoginPage() {
  return (
    <main className="grid min-h-screen place-items-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex justify-center"><Logo /></div>
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Masuk atau daftar</CardTitle>
            <CardDescription>{hasSupabase ? "Akun baru mendapat 10 kredit awal." : "Mode demo: login belum aktif karena Supabase belum dikonfigurasi."}</CardDescription>
          </CardHeader>
          <CardContent>
            {hasSupabase ? <LoginForm /> : <Button asChild className="w-full"><Link href="/dashboard">Lihat dashboard demo</Link></Button>}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
