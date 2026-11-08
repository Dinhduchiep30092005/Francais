"""Build CO/luyen-reponse.html: a local listen-and-answer drill of the CO questions whose
options are only read in the audio ("Réponse A–D"), for every série with CO/serie-NN/answers.md.

Usage: python tools/make_co_drill.py
The page loads audio/images by relative path (serie-NN/audio/qNN.mp3), so open it from CO/.
"""
import json
import re
from pathlib import Path

CO = Path(__file__).resolve().parent.parent / "CO"
# tcfmentor republished série 06 as série 13 (same 39 questions/answers) -> skip the copy.
DUPLICATES = {"13": "06"}

items = []
for md in sorted(CO.glob("serie-*/answers.md")):
    s = md.parent.name.split("-")[1]
    if s in DUPLICATES:
        continue
    text = md.read_text(encoding="utf-8")
    found = {}
    # "Câu 1 – N", hoặc danh sách khi không liên tiếp (CO 23: "Câu 1, 2, …, 8, 10")
    m = re.search(r"### Câu (?:1 – \d+|[\d, ]+) \(lựa chọn nằm trong audio\)\n(.+)", text)
    if m:
        for n, ans, img in re.findall(r"(\d+)\. \*\*([A-D])\*\*( \(ảnh q\d+\))?", m.group(1)):
            found[int(n)] = (ans, bool(img))
    for n, ans in re.findall(r"### Câu (\d+) — Đáp án: ([A-D])\n\(lựa chọn nằm trong audio\)", text):
        found[int(n)] = (ans, False)
    for n, (ans, img) in sorted(found.items()):
        q = f"q{n:02d}"
        audio = f"serie-{s}/audio/{q}.mp3"
        image = f"serie-{s}/images/{q}.webp"
        assert (CO / audio).exists(), audio
        has_img = img and (CO / image).exists()
        items.append({"id": f"{s}-{n:02d}", "s": s, "n": n, "a": ans,
                      "audio": audio, "img": image if has_img else None})

template = (Path(__file__).parent / "co_drill_template.html").read_text(encoding="utf-8")
out = CO / "luyen-reponse.html"
out.write_text(template.replace("/*DATA*/[]", json.dumps(items, ensure_ascii=False)), encoding="utf-8")
by = {}
for it in items:
    by[it["s"]] = by.get(it["s"], 0) + 1
print(f"{out}: {len(items)} câu", by)
