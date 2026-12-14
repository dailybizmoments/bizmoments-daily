import Link from "next/link";
import { Captions, Check, Crop, Scissors, ShieldCheck, Wallet, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Logo } from "@/components/logo";
import { PACKS } from "@/lib/mock";
import { rupiah } from "@/lib/utils";

const FITUR = [
  { icon: Scissors, judul: "Pilih momen otomatis", isi: "AI membaca transkrip dan memilih bagian paling kuat, lengkap dengan timestamp dan alasannya." },
  { icon: Wand2, judul: "Hook & caption", isi: "Judul, hook pembuka, caption, dan hashtag untuk tiap klip dalam bahasa target penonton." },
  { icon: Crop, judul: "Reframe 9:16", isi: "Potong dan atur ulang ke format vertikal untuk Reels, Shorts, dan TikTok." },
  { icon: Captions, judul: "Subtitle terbaca", isi: "Subtitle bahasa Indonesia dan Inggris dengan gaya yang mudah dibaca di layar kecil." },
  { icon: ShieldCheck, judul: "Cek kualitas & izin", isi: "Pemeriksaan aturan dan hak sumber sebelum klip diajukan. Kamu yang memutuskan tayang." },
  { icon: Wallet, judul: "Tanpa langganan", isi: "Beli kredit sesuai kebutuhan. Kredit tidak hangus tiap bulan." },
];

const LANGKAH = [
  { n: "1", judul: "Tambah video", isi: "Tempel link atau unggah video panjangmu." },
  { n: "2", judul: "AI memilih momen", isi: "Tinjau daftar klip dan setujui sebelum produksi." },
  { n: "3", judul: "Ekspor & posting", isi: "Unduh klip 9:16 lengkap dengan caption, lalu posting sendiri." },
];

const FAQ = [
  ["Apakah ada langganan bulanan?", "Tidak. Kamu membeli paket kredit sekali bayar, dan memakainya kapan saja."],
  ["Apakah klip langsung terposting?", "Tidak. Tidak ada yang tayang tanpa persetujuanmu. Kamu yang memutuskan dan memposting."],
  ["Video apa yang boleh diproses?", "Hanya video milikmu atau yang izinnya jelas. Kamu bertanggung jawab atas hak cipta sumbernya."],
];

export default function Home() {
  return (
    <>
      <header className="sticky top-0 z-20 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <Logo />
          <nav className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">
            <a href="#fitur" className="hover:text-foreground">Fitur</a>
            <a href="#harga" className="hover:text-foreground">Harga</a>
            <a href="#faq" className="hover:text-foreground">FAQ</a>
          </nav>
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm"><Link href="/kantor">Kantor 3D</Link></Button>
            <Button asChild size="sm"><Link href="/dashboard">Buka dashboard</Link></Button>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-4xl px-4 py-20 text-center md:py-28">
          <Badge className="mb-5">Tanpa langganan bulanan</Badge>
          <h1 className="text-4xl font-bold tracking-tight md:text-6xl">
            Video panjang jadi <span className="text-primary">klip pendek</span> dalam hitungan menit
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-muted-foreground">
            AI memilih momen terbaik, menulis hook dan caption, lalu menyiapkan klip vertikal untuk kreator Indonesia. Bayar sesuai pemakaian.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg"><Link href="/dashboard/klip-baru">Coba sekarang</Link></Button>
            <Button asChild size="lg" variant="outline"><a href="#harga">Lihat harga</a></Button>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">Tampilan awal dengan data contoh.</p>
        </section>

        <section id="fitur" className="mx-auto max-w-6xl px-4 py-12">
          <h2 className="text-center text-2xl font-bold md:text-3xl">Semua yang kamu butuhkan untuk clipping</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FITUR.map(({ icon: Icon, judul, isi }) => (
              <Card key={judul}>
                <CardHeader>
                  <span className="mb-2 grid size-10 place-items-center rounded-md bg-primary/15 text-primary"><Icon className="size-5" /></span>
                  <CardTitle>{judul}</CardTitle>
                  <CardDescription>{isi}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-12">
          <h2 className="text-center text-2xl font-bold md:text-3xl">Cara kerjanya</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {LANGKAH.map(l => (
              <Card key={l.n}><CardHeader>
                <span className="grid size-8 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{l.n}</span>
                <CardTitle className="mt-2">{l.judul}</CardTitle><CardDescription>{l.isi}</CardDescription>
              </CardHeader></Card>
            ))}
          </div>
        </section>

        <section id="harga" className="mx-auto max-w-6xl px-4 py-12">
          <h2 className="text-center text-2xl font-bold md:text-3xl">Bayar sekali, pakai kapan saja</h2>
          <p className="mt-2 text-center text-muted-foreground">1 kredit = 1 menit video sumber. Harga di bawah masih contoh dan belum final.</p>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {PACKS.map(p => (
              <Card key={p.id} className={p.unggulan ? "border-primary" : ""}>
                <CardHeader>
                  <div className="flex items-center justify-between"><CardTitle>{p.nama}</CardTitle>{p.unggulan && <Badge>Populer</Badge>}</div>
                  <p className="text-3xl font-bold">{rupiah(p.harga)}</p>
                  <CardDescription>{p.catatan}</CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2 text-sm">
                    <li className="flex gap-2"><Check className="size-4 text-success" />{p.kredit} kredit</li>
                    <li className="flex gap-2"><Check className="size-4 text-success" />Kredit tidak hangus</li>
                    <li className="flex gap-2"><Check className="size-4 text-success" />Persetujuan sebelum tayang</li>
                  </ul>
                  <Button asChild className="mt-5 w-full" variant={p.unggulan ? "default" : "secondary"}><Link href="/dashboard/kredit">Pilih paket</Link></Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <section id="faq" className="mx-auto max-w-3xl px-4 py-12">
          <h2 className="text-center text-2xl font-bold md:text-3xl">Pertanyaan umum</h2>
          <div className="mt-6 space-y-3">
            {FAQ.map(([q, a]) => (
              <details key={q} className="rounded-lg border bg-card p-4 open:border-primary/50">
                <summary className="cursor-pointer font-medium">{q}</summary>
                <p className="mt-2 text-sm text-muted-foreground">{a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="mt-12 border-t py-8 text-center text-sm text-muted-foreground">
        Studio Klip · Kamu bertanggung jawab atas hak cipta dan aturan platform untuk konten yang kamu proses.
      </footer>
    </>
  );
}
