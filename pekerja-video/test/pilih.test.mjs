import test from "node:test";
import assert from "node:assert/strict";
import { bangunPrompt, fmt, validasi } from "../src/pilih.mjs";

const segmen = [
  { start: 0, end: 10, text: "Halo semuanya selamat datang di podcast bisnis santai." },
  { start: 12, end: 40, text: "Modal terbesar saya bukan uang, tapi berani gagal tiga kali." },
  { start: 100, end: 140, text: "Pelanggan pertama saya itu tetangga, saya antar sendiri pakai motor." },
];
const base = { segmen, durasiVideo: 200, jumlah: 3 };

test("fmt", () => { assert.equal(fmt(65), "1:05"); assert.equal(fmt(3725), "1:02:05"); });
test("klip valid diterima", () => {
  const r = validasi(JSON.stringify([{ mulai: 12, selesai: 40 + 5, kutipan: "Modal terbesar saya bukan uang", alasan: "hook" }]), base);
  assert.equal(r.klip.length, 1); assert.equal(r.klip[0].durasi, 33);
});
test("kutipan karangan ditolak", () => {
  const r = validasi(JSON.stringify([{ mulai: 12, selesai: 45, kutipan: "Saya untung seratus juta dalam sehari", alasan: "x" }]), base);
  assert.equal(r.klip.length, 0); assert.match(r.alasan[0], /kutipan/);
});
test("durasi di luar 15-60 ditolak", () => {
  assert.equal(validasi(JSON.stringify([{ mulai: 12, selesai: 20, kutipan: "Modal terbesar saya", alasan: "" }]), base).klip.length, 0);
  assert.equal(validasi(JSON.stringify([{ mulai: 0, selesai: 90, kutipan: "Halo semuanya", alasan: "" }]), base).klip.length, 0);
});
test("di luar durasi video & tumpang tindih ditolak", () => {
  assert.equal(validasi(JSON.stringify([{ mulai: 190, selesai: 230, kutipan: "x", alasan: "" }]), base).klip.length, 0);
  const r = validasi(JSON.stringify([
    { mulai: 12, selesai: 40, kutipan: "Modal terbesar saya bukan uang", alasan: "" },
    { mulai: 30, selesai: 60, kutipan: "berani gagal tiga kali", alasan: "" }]), base);
  assert.equal(r.klip.length, 1);
});
test("jawaban bukan JSON", () => { assert.equal(validasi("maaf tidak bisa", base).klip.length, 0); });
test("jumlah dibatasi & JSON dibungkus teks", () => {
  const j = JSON.stringify([
    { mulai: 12, selesai: 40, kutipan: "Modal terbesar saya bukan uang", alasan: "" },
    { mulai: 100, selesai: 135, kutipan: "Pelanggan pertama saya itu tetangga", alasan: "" }]);
  assert.equal(validasi("Ini hasilnya:\n" + j, { ...base, jumlah: 1 }).klip.length, 1);
});
test("prompt memuat timestamp dan aturan", () => {
  const p = bangunPrompt({ segmen, aturan: "TikTok", jumlah: 2 });
  assert.match(p, /\[0:12\] Modal terbesar/); assert.match(p, /TikTok/);
});
