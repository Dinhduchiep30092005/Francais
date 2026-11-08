"""Extract answers from a tcfmentor results page saved with Ctrl+S ("Webpage, Complete").

Usage (needs beautifulsoup4, e.g. `uv run --no-project --with beautifulsoup4 python -I ...`):
    python extract_saved_quiz.py ce 09 "C:/Users/OS/Downloads/Compréhension écrite - Série 09 - TCF Mentor.html"
    python extract_saved_quiz.py co 06 "C:/Users/OS/Downloads/Compréhension orale - Série 06 - TCF Mentor.html"
    python extract_saved_quiz.py ce 14 "D:/Francais/data/Compréhension écrite - Série 14 - TCF Mentor.html" --auto

--auto: bài do tools/tcfmentor_autorun.js làm (luôn chọn lựa chọn đầu) → bỏ "Bạn chọn" và kết quả lần làm.
Thứ tự A–D = data-pos (cố định); thứ tự hiển thị trên site bị xáo ngẫu nhiên mỗi lần Start Quiz (chỉ CE).

ce -> CE/serie-NN/{data.txt, explanations.txt, images/qNN.webp}; then run make_ce_md.py NN.
co -> CO/serie-NN/answers.md (images/audio are already downloaded via the manifest).
"""
import re
import shutil
import sys
from pathlib import Path
from urllib.parse import unquote

from bs4 import BeautifulSoup

sys.stdout.reconfigure(encoding="utf-8")
L = "ABCD"
ROOT = Path(r"D:\Francais")


def clean(t):
    t = re.sub(r"[❌✅]", "", t)
    return " ".join(t.split())


def parse(html_path):
    soup = BeautifulSoup(Path(html_path).read_text(encoding="utf-8"), "html.parser")
    qs = []
    for n, it in enumerate(soup.select("li.wpProQuiz_listItem"), 1):
        for t in it.select("script,style,audio,.ld-quiz-question-item__status"):
            t.decompose()
        legend = it.select_one(".wpProQuiz_question_text")
        imgs = [unquote(i["src"]) for i in legend.select("img")] if legend else []
        question = clean(legend.get_text(" ")) if legend else ""
        opts = sorted(it.select(".wpProQuiz_questionListItem"), key=lambda d: int(d["data-pos"]))
        texts, correct, chosen = [], "", ""
        for j, o in enumerate(opts):
            texts.append(clean(o.select_one("label").get_text(" ")))
            if "wpProQuiz_answerCorrect" in " ".join(o.get("class", [])) or \
                    "wpProQuiz_answerCorrectIncomplete" in o.get("class", []):
                correct += L[j]
            if o.select_one("label.is-selected"):
                chosen += L[j]
        expl = ""
        for cls in ("wpProQuiz_correct", "wpProQuiz_incorrect"):
            d = it.select_one(f".wpProQuiz_response .{cls}")
            if d and "display: none" not in (d.get("style") or "").replace("display:none", "display: none"):
                m = d.select_one(".wpProQuiz_AnswerMessage")
                expl = clean(m.get_text(" ")) if m else ""
        qs.append(dict(n=n, q=question, imgs=imgs, opts=texts, a=correct, me=chosen, ex=expl))
    stats = {}
    for p in soup.select(".wpProQuiz_results p"):
        t = clean(p.get_text(" "))
        if m := re.match(r"(\d+) of (\d+) Questions answered correctly", t):
            stats["ok"], stats["total"] = m.groups()
        elif m := re.match(r"Your time: (\S+)", t):
            stats["time"] = m.group(1)
        elif m := re.match(r"You have reached (\d+) of (\d+) point\(s\), \( ([\d.]+)% \)", t):
            stats["pts"], stats["maxpts"], stats["pct"] = m.groups()
    return qs, stats


def copy_img(html_path, src, dest):
    p = Path(src)
    if not p.is_absolute():
        p = Path(html_path).parent / src
    dest.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(p, dest)


def do_ce(serie, html_path, qs):
    out = ROOT / "CE" / f"serie-{serie}"
    out.mkdir(parents=True, exist_ok=True)
    data, ex = [], []
    for q in qs:
        assert len(q["opts"]) == 4 and len(q["a"]) == 1, q
        data.append(f'{q["n"]}|{q["q"]}|{q["a"]}|{q["me"]}|{" ~ ".join(q["opts"])}')
        if q["ex"]:
            ex.append(f'{q["n"]}|{q["ex"]}')
        if q["imgs"]:
            copy_img(html_path, q["imgs"][0], out / "images" / f'q{q["n"]:02d}.webp')
        else:
            print("no image for", q["n"])
    (out / "data.txt").write_text("\n".join(data) + "\n", encoding="utf-8", newline="\n")
    (out / "explanations.txt").write_text("\n".join(ex) + "\n", encoding="utf-8", newline="\n")
    print(f"CE {serie}: {len(data)} questions, {len(ex)} explanations")


def do_co(serie, html_path, qs, stats):
    out = ROOT / "CO" / f"serie-{serie}"
    blind = [q for q in qs if all(re.fullmatch(r"(R[ée]ponse|Proposition) [A-D]", t) for t in q["opts"])]
    bn = [q["n"] for q in blind]
    nb = len(blind)
    contiguous = bn == list(range(1, nb + 1))  # CO 23: câu 1–8 và 10
    blind_txt = f"Câu 1–{nb}" if contiguous else "Các câu " + ", ".join(map(str, bn))
    with_img = [q["n"] for q in qs if q["imgs"]]
    auto = stats is None
    o = [f"# Compréhension orale – Série {serie} – Đề & đáp án", "",
         "Nguồn: tcfmentor.com (trang kết quả sau khi làm bài)."]
    if not auto:
        pct = stats.get("pct", "").replace(".", ",")
        o.append(f'Kết quả lần làm: {stats.get("ok")}/{stats.get("total")} câu đúng – '
                 f'{stats.get("pts")}/{stats.get("maxpts")} điểm ({pct} %) – thời gian {stats.get("time")}.')
    o += ["", f"Câu hỏi được đọc trong audio (`audio/qNN.mp3`). {blind_txt} chỉ có lựa chọn \"Réponse A–D\" "
          f"(nội dung trong audio; câu có ảnh: {', '.join(f'`images/q{n:02d}.webp`' for n in with_img) or 'không'}). "
          f"Các câu còn lại có lựa chọn hiện trên màn hình như dưới đây.", "",
          "## Bảng đáp án nhanh", ""]
    if auto:
        o += ["| Câu | Đáp án | | Câu | Đáp án | | Câu | Đáp án |", "|---|---|---|---|---|---|---|---|"]
    else:
        o += ["| Câu | Đáp án | Bạn chọn | | Câu | Đáp án | Bạn chọn | | Câu | Đáp án | Bạn chọn |",
              "|---|---|---|---|---|---|---|---|---|---|---|"]

    def cell(q):
        if auto:
            return f'{q["n"]} | **{q["a"]}**'
        return f'{q["n"]} | **{q["a"]}** | {q["me"] or "—"} {"✓" if q["a"] == q["me"] else "✗"}'

    third = (len(qs) + 2) // 3
    for i in range(third):
        cells = [cell(qs[i + third * k]) if i + third * k < len(qs) else (" | " if auto else " | | ") for k in range(3)]
        o.append("| " + " | | ".join(cells) + " |")
    head = f"Câu 1 – {nb}" if contiguous else "Câu " + ", ".join(map(str, bn))
    o += ["", "## Chi tiết từng câu", "", f"### {head} (lựa chọn nằm trong audio)",
          " · ".join(f'{q["n"]}. **{q["a"]}**' + (f' (ảnh q{q["n"]:02d})' if q["imgs"] else "") for q in blind), ""]
    for q in [q for q in qs if q["n"] not in bn]:
        o += [f'### Câu {q["n"]} — Đáp án: {q["a"]}']
        if q["q"]:
            o += ["", f'**{q["q"]}**', ""]
        for j, t in enumerate(q["opts"]):
            if L[j] in q["a"]:
                o.append(f"- **{L[j]}. {t}** ✅")
            else:
                o.append(f"- {L[j]}. {t}" + (" ❌ (bạn chọn)" if L[j] in q["me"] else ""))
        if q["ex"]:
            o += ["", f'> **Giải thích:** {q["ex"]}']
        o.append("")
    (out / "answers.md").write_text("\n".join(o), encoding="utf-8", newline="\n")
    print(f"CO {serie}: {len(qs)} questions, audio-only {bn}, stats {stats}")


if __name__ == "__main__":
    kind, serie, html = sys.argv[1], sys.argv[2], sys.argv[3]
    qs, stats = parse(html)
    if "--auto" in sys.argv[4:]:
        for q in qs:
            q["me"] = ""
        stats = None
    if kind == "ce":
        do_ce(serie, html, qs)
    else:
        do_co(serie, html, qs, stats)
