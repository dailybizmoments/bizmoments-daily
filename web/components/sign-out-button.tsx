"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

export function SignOutButton() {
  const router = useRouter();
  return (
    <Button variant="ghost" size="sm" className="w-full justify-start text-muted-foreground" onClick={async () => {
      await createClient().auth.signOut();
      router.push("/login"); router.refresh();
    }}><LogOut />Keluar</Button>
  );
}
