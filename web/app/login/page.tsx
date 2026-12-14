import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Logo } from "@/components/logo";

export const metadata: Metadata = { title: "Masuk — Studio Klip" };

export default function LoginPage() {
  return (
    <main className="grid min-h-screen place-items-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex justify-center"><Logo /></div>
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Masuk</CardTitle>
            <CardDescription>Login akan tersambung ke Supabase Auth. Untuk sekarang, lanjut ke dashboard contoh.</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4">
              <div><Label htmlFor="email">Email</Label><Input id="email" type="email" placeholder="kamu@email.com" disabled /></div>
              <div><Label htmlFor="pw">Kata sandi</Label><Input id="pw" type="password" disabled /></div>
              <Button className="w-full" disabled>Masuk</Button>
            </form>
            <Button asChild variant="outline" className="mt-3 w-full"><Link href="/dashboard">Lihat dashboard contoh</Link></Button>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
