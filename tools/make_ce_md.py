"""Build a CE série Markdown sheet from data extracted on the tcfmentor results page.

Usage: python make_ce_md.py 04
Reads CE/serie-NN/data.txt (n|question|correct|chosen|optA ~ optB ~ optC ~ optD)
and, if present, CE/serie-NN/explanations.txt (n|text); writes CE/serie-NN/serie-NN.md.
"""
import sys
from pathlib import Path

serie = sys.argv[1]
root = Path(rf"D:\Francais\CE\serie-{serie}")
L = "ABCD"

rows = [l.rstrip("\n").split("|") for l in (root / "data.txt").read_text(encoding="utf-8").splitlines() if l.strip()]
ex = {}
ex_file = root / "explanations.txt"
if ex_file.exists():
    for l in ex_file.read_text(encoding="utf-8").splitlines():
        if l.strip():
            n, t = l.split("|", 1)
            ex[n] = t

ok = sum(r[2] == r[3] for r in rows)
o = [f"# Compréhension écrite – Série {serie} – Đề, đáp án & giải thích", "",
     "Nguồn: tcfmentor.com (trang kết quả sau khi làm bài).",
     f"Kết quả lần làm: {ok}/{len(rows)} câu đúng.", "",
     "Mỗi câu có một tài liệu/đoạn văn dạng ảnh (`images/qNN.webp`), câu hỏi, 4 lựa chọn và giải thích của tcfmentor (nếu có).", "",
     "## Bảng đáp án nhanh", "",
     "| Câu | Đáp án | Bạn chọn | | Câu | Đáp án | Bạn chọn | | Câu | Đáp án | Bạn chọn |",
     "|---|---|---|---|---|---|---|---|---|---|---|"]


def cell(r):
    return f"{r[0]} | **{r[2]}** | {r[3] or '—'} {'✓' if r[2] == r[3] else '✗'}"


third = (len(rows) + 2) // 3
for i in range(third):
    cells = [cell(rows[i + third * k]) if i + third * k < len(rows) else " | | " for k in range(3)]
    o.append("| " + " | | ".join(cells) + " |")

o += ["", "## Chi tiết từng câu", ""]
for n, q, a, me, opts in rows:
    o += [f"### Câu {n} — Đáp án: {a}", "", f"![Câu {n}](images/q{int(n):02d}.webp)", "", f"**{q}**", ""]
    for j, t in enumerate(opts.split(" ~ ")):
        if L[j] == a:
            o.append(f"- **{L[j]}. {t}** ✅")
        else:
            o.append(f"- {L[j]}. {t}" + (" ❌ (bạn chọn)" if L[j] == me else ""))
    o += ["", f"> **Giải thích:** {ex[n]}" if n in ex else "> *(Trang không có giải thích cho câu này.)*", ""]

out = root / f"serie-{serie}.md"
out.write_text("\n".join(o), encoding="utf-8")
print(f"saved {out} ({ok}/{len(rows)} correct, {len(ex)} explanations)")
