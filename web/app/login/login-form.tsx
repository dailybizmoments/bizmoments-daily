"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";

export function LoginForm() {
  const router = useRouter();
  const [mode, setMode] = useState<"masuk" | "daftar">("masuk");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setLoading(true); setMsg(null);
    const supabase = createClient();
    try {
      if (mode === "masuk") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.push("/dashboard"); router.refresh();
      } else {
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        if (data.session) { router.push("/dashboard"); router.refresh(); }
        else setMsg({ ok: true, text: "Akun dibuat. Cek email kamu untuk konfirmasi, lalu masuk." });
      }
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "Terjadi kesalahan." });
    } finally { setLoading(false); }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div><Label htmlFor="email">Email</Label><Input id="email" type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="kamu@email.com" /></div>
      <div><Label htmlFor="pw">Kata sandi</Label><Input id="pw" type="password" required minLength={8} autoComplete={mode === "masuk" ? "current-password" : "new-password"} value={password} onChange={e => setPassword(e.target.value)} placeholder="Minimal 8 karakter" /></div>
      {msg && <p role="status" className={msg.ok ? "text-sm text-success" : "text-sm text-destructive"}>{msg.text}</p>}
      <Button className="w-full" disabled={loading}>{loading && <Loader2 className="animate-spin" />}{mode === "masuk" ? "Masuk" : "Daftar"}</Button>
      <p className="text-center text-sm text-muted-foreground">
        {mode === "masuk" ? "Belum punya akun?" : "Sudah punya akun?"}{" "}
        <button type="button" className="text-primary hover:underline" onClick={() => { setMode(mode === "masuk" ? "daftar" : "masuk"); setMsg(null); }}>
          {mode === "masuk" ? "Daftar" : "Masuk"}
        </button>
      </p>
    </form>
  );
}
