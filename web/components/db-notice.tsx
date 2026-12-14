export function DbNotice({ live, error }: { live: boolean; error?: string }) {
  if (error) return <p role="alert" className="rounded-md border border-warning/40 bg-warning/10 p-3 text-sm text-warning">{error}</p>;
  if (!live) return <p className="rounded-md border bg-muted/40 p-3 text-xs text-muted-foreground">Mode demo: data contoh. Isi variabel Supabase di server untuk memakai data asli.</p>;
  return null;
}
