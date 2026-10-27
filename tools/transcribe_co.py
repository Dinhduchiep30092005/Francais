"""Transcribe one CO série's audio files to a Markdown study sheet.

Usage: python transcribe_co.py 01
"""
import sys
from pathlib import Path

from faster_whisper import WhisperModel

serie = sys.argv[1]
root = Path(rf"D:\Francais\CO\serie-{serie}")
audio_dir = root / "audio"
out = root / f"serie-{serie}-transcript.md"

model = WhisperModel("large-v3-turbo", device="cpu", compute_type="int8")

lines = [f"# Compréhension orale – Série {serie} – Transcription\n"]
for mp3 in sorted(audio_dir.glob("q*.mp3")):
    segments, _ = model.transcribe(str(mp3), language="fr", beam_size=5, vad_filter=True)
    text = "\n".join(s.text.strip() for s in segments)
    lines.append(f"## Question {mp3.stem[1:]}\n\n{text}\n")
    print(mp3.name, "done", flush=True)
    out.write_text("\n".join(lines), encoding="utf-8")

print("saved", out)
