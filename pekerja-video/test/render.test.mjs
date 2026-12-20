import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { bangunSrt, cekMutu, renderKlip, ts } from "../src/render.mjs";

test("ts format SRT", () => { assert.equal(ts(3723.456), "01:02:03,456"); assert.equal(ts(-1), "00:00:00,000"); });

test("srt: relatif ke awal klip, terpotong di batas, dipecah per kata", () => {
  const seg = [{ start: 0, end: 5, text: "di luar klip" }, { start: 8, end: 14, text: "satu dua tiga empat lima enam tujuh delapan" }, { start: 40, end: 50, text: "setelah" }];
  const srt = bangunSrt(seg, 10, 20, 6);
  assert.match(srt, /^1\n00:00:00,000 --> /);
  assert.ok(!srt.includes("di luar") && !srt.includes("setelah"));
  assert.ok(srt.includes("00:00:04,000"));
});

const ada = spawnSync("ffmpeg", ["-hide_banner", "-filters"]).stdout?.toString().includes("subtitles");
test("render integrasi (ffmpeg sintetis)", { skip: !ada && "ffmpeg/libass tidak ada" }, async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "klip-"));
  const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc2=s=1280x720:r=25:d=30", "-f", "lavfi", "-i", "sine=f=440:d=30", "-c:v", "libx264", "-c:a", "aac", "-shortest", path.join(dir, "sumber.mp4")]);
  assert.equal(r.status, 0, r.stderr?.toString());
  const segmen = [{ start: 2, end: 8, text: "ini kalimat percobaan untuk subtitle klip" }, { start: 9, end: 20, text: "kalimat kedua yang lebih panjang lagi supaya terpecah" }];
  const h = await renderKlip({ dir, segmen, klip: { no: 1, mulai: 1, selesai: 21 } });
  assert.ok(h.qa.ok, JSON.stringify(h.qa));
  assert.ok(Math.abs(h.qa.durasi - 20) < 1);
  const buruk = await cekMutu(path.join(dir, "sumber.mp4"));
  assert.equal(buruk.ok, false);
});
