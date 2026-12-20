"""Transkrip video ke JSON bertimestamp memakai faster-whisper (berjalan lokal, tanpa API)."""
import json, sys
from faster_whisper import WhisperModel

src, out, model = sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else "small"
m = WhisperModel(model, device="cpu", compute_type="int8")
segs, info = m.transcribe(src, vad_filter=True)
data = [{"start": round(s.start, 2), "end": round(s.end, 2), "text": s.text.strip()} for s in segs if s.text.strip()]
json.dump({"bahasa": info.language, "segmen": data}, open(out, "w"), ensure_ascii=False)
