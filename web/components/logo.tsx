import Link from "next/link";
import { Clapperboard } from "lucide-react";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2 font-semibold">
      <span className="grid size-8 place-items-center rounded-md bg-primary text-primary-foreground"><Clapperboard className="size-4" /></span>
      Studio Klip
    </Link>
  );
}
