import { spawn } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { SISTEM, bangunPrompt, validasi } from "./pilih.mjs";

const jalan = (cmd, args, opsi = {}) => new Promise((res, rej) => {
  const p = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"], ...opsi });
  let out = "", err = ""; p.stdout.on("data", d => (out += d)); p.stderr.on("data", d => (err += d));
  p.on("error", e => rej(new Error(`${cmd} tidak bisa dijalankan: ${e.message}`)));
  p.on("close", k => (k === 0 ? res(out) : rej(new Error(`${cmd} gagal (kode ${k}): ${err.slice(-400)}`))));
});

export async function infoVideo(url) {
  const o = await jalan("yt-dlp", ["--no-playlist", "--print", "%(duration)s|%(title)s", "--no-download", url]);
  const [dur, ...judul] = o.trim().split("|");
  return { durasi: Number(dur), judul: judul.join("|") };
}
export async function unduh(url, dir) {
  await mkdir(dir, { recursive: true });
  await jalan("yt-dlp", ["--no-playlist", "-f", "bv*[height<=1080]+ba/b", "--merge-output-format", "mp4", "-o", path.join(dir, "sumber.%(ext)s"), url]);
  return path.join(dir, "sumber.mp4");
}
export async function transkrip(file, dir, model) {
  const out = path.join(dir, "transkrip.json");
  await jalan("python3", [new URL("../transcribe.py", import.meta.url).pathname, file, out, model]);
  return JSON.parse(await readFile(out, "utf8"));
}
export async function usulKlip({ segmen, durasiVideo, aturan, jumlah, kunci, model }) {
  const ai = new Anthropic({ apiKey: kunci });
  const prompt = bangunPrompt({ segmen, aturan, jumlah });
  let terakhir = { klip: [], alasan: [] };
  for (let coba = 0; coba < 2; coba++) {
    const r = await ai.messages.create({ model, max_tokens: 3000, system: SISTEM, messages: [{ role: "user", content: prompt + (coba ? "\n\nPerbaiki kesalahan ini dan jawab ulang:\n" + terakhir.alasan.join("\n") : "") }] });
    const teks = r.content.filter(b => b.type === "text").map(b => b.text).join("");
    terakhir = validasi(teks, { segmen, durasiVideo, jumlah });
    if (terakhir.klip.length) break;
  }
  return terakhir;
}
export const simpanJson = (file, data) => writeFile(file, JSON.stringify(data, null, 2));
