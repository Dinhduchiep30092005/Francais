"""Build the Palier web app's static data from the CE/CO/EE/EO source folders.

Usage: python tools/build_web_data.py
Writes web/public/data/{ce,co,ee,eo}/*.json and index.json, and links
web/public/media/co to CO/ so the audio and images are not duplicated.
Stops with an error if any source file does not have the expected shape.
"""
import html
import json
import os
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "web" / "public" / "data"
LETTERS = "ABCD"
QUESTIONS = 39
COMBINAISONS = 6
TASKS = 3

sys.stdout.reconfigure(encoding="utf-8")


def read(path):
    return path.read_text(encoding="utf-8")


def write_json(rel_path, value):
    path = OUT / rel_path
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def serie_dirs(skill):
    return sorted((ROOT / skill).glob("serie-[0-9][0-9]"))


def serie_number(path):
    return int(path.name.removeprefix("serie-"))


def check(condition, where, message):
    if not condition:
        raise SystemExit(f"{where}: {message}")


def split_by_question(text):
    parts = re.split(r"^<!-- q(\d+) -->[ \t]*$", text, flags=re.M)
    return {int(n): body for n, body in zip(parts[1::2], parts[2::2])}


def clean_inline(text):
    text = re.sub(r"</?[a-zA-Z][^>]*>", "", text).replace("**", "")
    text = re.sub(r"(?<![\w*])\*(?=\S)(.+?)(?<=\S)\*(?![\w*])", r"\1", text)
    text = re.sub(r"\\([\\`*_{}\[\]()#+.!-])", r"\1", text)
    return html.unescape(text).strip()


def document_lines(markup, centered):
    lines = []
    for raw in re.split(r"<br\s*/?>|\n", markup):
        line = clean_inline(raw)
        if line:
            lines.append([re.sub(r"^- ", "• ", line), centered])
    return lines


def parse_document(text):
    """Turn one question's documents.md block into [[line, centered], ...]."""
    lines = []
    for part in re.split(r"(<p\b[^>]*>.*?</p>)", text, flags=re.S):
        if part.startswith("<p"):
            lines += document_lines(part, 'align="center"' in part.split(">", 1)[0])
        else:
            lines += document_lines(part, False)
    return lines


def build_ce():
    series = []
    for folder in serie_dirs("CE"):
        serie = serie_number(folder)
        docs = split_by_question(read(folder / "documents.md"))
        explanations = dict(
            line.split("|", 1) for line in read(folder / "explanations.txt").splitlines() if line.strip()
        )
        questions = []
        # Each line is n|question|correct|chosen|options; "chosen" is an old attempt and is not exam data.
        for line in read(folder / "data.txt").splitlines():
            if not line.strip():
                continue
            n, *question, answer, _chosen, options = line.split("|")
            where = f"CE série {serie} q{n}"
            options = options.split(" ~ ")
            check(len(options) == 4, where, "expected 4 options")
            check(answer in LETTERS and len(answer) == 1, where, f"bad answer {answer!r}")
            document = parse_document(docs.get(int(n), ""))
            check(document, where, "empty document")
            questions.append({
                "n": int(n),
                "question": "|".join(question).strip(),
                "answer": answer,
                "options": [o.strip() for o in options],
                "document": document,
                "explanation": explanations.get(n, ""),
            })
        check([q["n"] for q in questions] == list(range(1, QUESTIONS + 1)), f"CE série {serie}", "question numbers")
        write_json(f"ce/serie-{serie:02d}.json", {"skill": "CE", "serie": serie, "questions": questions})
        series.append({"serie": serie, "questions": len(questions)})
    return series


def parse_transcript(path):
    if not path.exists():
        return {}
    parts = re.split(r"^## Question (\d+)[ \t]*$", read(path), flags=re.M)
    return {int(n): body.strip() for n, body in zip(parts[1::2], parts[2::2])}


def parse_co_details(text):
    """Per-question detail sections: {n: {options, answer}}; options is empty if they are only in the audio."""
    details = {}
    parts = re.split(r"^### Câu (\d+) — Đáp án: ([A-D])[ \t]*$", text, flags=re.M)
    for n, answer, body in zip(parts[1::3], parts[2::3], parts[3::3]):
        # Marks and notes after the option text (✅, ❌ bạn chọn, nguyên văn…) are not part of the option.
        options = re.findall(r"^- (?:\*\*)?[A-D]\. (.*?)(?:\*\*)?(?: (?:✅|❌).*)?[ \t]*$", body, flags=re.M)
        details[int(n)] = {"options": [option.strip() for option in options], "answer": answer}
    return details


def build_co():
    series = []
    for folder in serie_dirs("CO"):
        serie = serie_number(folder)
        name = f"serie-{serie:02d}"
        text = read(folder / "answers.md")
        answers = {int(n): a for n, a in re.findall(r"\|\s*(\d+)\s*\|\s*\*\*([A-D]+)\*\*", text)}
        details = parse_co_details(text)
        transcripts = parse_transcript(folder / f"{name}-transcript.md")
        check(sorted(answers) == list(range(1, QUESTIONS + 1)), f"CO série {serie}", "answer table")
        questions = []
        for n in range(1, QUESTIONS + 1):
            where = f"CO série {serie} q{n}"
            answer = answers[n]
            check(len(answer) == 1, where, f"bad answer {answer!r}")
            detail = details.get(n, {"options": [], "answer": answer})
            check(len(detail["options"]) in (0, 4), where, "expected 4 options or none")
            check(detail["answer"] == answer, where, "answer table disagrees with detail section")
            audio = folder / "audio" / f"q{n:02d}.mp3"
            image = folder / "images" / f"q{n:02d}.webp"
            check(audio.exists(), where, "missing audio")
            questions.append({
                "n": n,
                "answer": answer,
                "options": detail["options"] or [f"Réponse {letter}" for letter in LETTERS],
                "audio": f"media/co/{name}/audio/q{n:02d}.mp3",
                "image": f"media/co/{name}/images/q{n:02d}.webp" if image.exists() else None,
                "transcript": transcripts.get(n),
            })
        write_json(f"co/{name}.json", {"skill": "CO", "serie": serie, "questions": questions})
        series.append({"serie": serie, "questions": len(questions)})
    return series


def parse_task(skill, session_id, k, t, limits, body):
    where = f"{skill} {session_id} combinaison {k} tâche {t}"
    suggested = re.search(r"^\*TEMPS SUGGERE : ([\d.-]+) MINUTES\*[ \t]*$", body, flags=re.M)
    check(suggested, where, "missing suggested time")
    body = body.replace(suggested.group(0), "")
    body = re.sub(r"^\d+ Min[ \t]*$", "", body, flags=re.M)

    head, *documents = re.split(r"^\*\*Document \d+ :\*\*[ \t]*$", body, flags=re.M)
    paragraphs = [p.strip() for p in re.split(r"\n\s*\n", head) if p.strip()]
    check(paragraphs, where, "empty prompt")
    # The source labels both documents "Document 1", so labels come from their position.
    documents = [{"label": f"Document {i}", "text": d.strip()} for i, d in enumerate(documents, 1)]
    title = paragraphs[0] if documents else None
    prompt = "\n\n".join(paragraphs[1:] if documents else paragraphs)

    task = {"t": t}
    if skill == "EE":
        low, high = re.fullmatch(r"(\d+) - (\d+) Mots", limits).groups()
        task |= {"min": int(low), "max": int(high)}
    else:
        task["seconds"] = int(re.fullmatch(r"(\d+) Secondes", limits).group(1))
    task |= {"suggested": suggested.group(1), "prompt": prompt, "title": title, "documents": documents}
    # Known source error: this prompt is about films but both documents are about summer internships.
    if (skill, session_id, k, t) == ("EE", "2026-01", 1, 3):
        task["needsReview"] = True
    return task


def build_sessions(skill):
    sessions = []
    for path in sorted((ROOT / skill).glob("session-*.md")):
        year, month = re.match(r"session-(\d{4})-(\d{2})-", path.name).groups()
        session_id = f"{year}-{month}"
        combo_parts = re.split(r"^## Combinaison (\d+)[ \t]*$", read(path), flags=re.M)
        combinaisons = []
        for k, combo_body in zip(combo_parts[1::2], combo_parts[2::2]):
            task_parts = re.split(r"^### Tâche (\d+) \(([^)]*)\)[ \t]*$", combo_body, flags=re.M)
            tasks = [
                parse_task(skill, session_id, int(k), int(t), limits, body)
                for t, limits, body in zip(task_parts[1::3], task_parts[2::3], task_parts[3::3])
            ]
            check(len(tasks) == TASKS, f"{skill} {session_id} combinaison {k}", "expected 3 tâches")
            combinaisons.append({"k": int(k), "tasks": tasks})
        check(len(combinaisons) == COMBINAISONS, f"{skill} {session_id}", "expected 6 combinaisons")
        write_json(f"{skill.lower()}/{session_id}.json", {
            "skill": skill, "session": session_id, "month": int(month), "combinaisons": combinaisons,
        })
        sessions.append({"session": session_id, "month": int(month), "combinaisons": len(combinaisons)})
    return sessions


def link_co_media():
    link = ROOT / "web" / "public" / "media" / "co"
    if link.exists():
        return
    link.parent.mkdir(parents=True, exist_ok=True)
    if os.name == "nt":
        import _winapi  # junctions need no admin rights, unlike Windows symlinks

        _winapi.CreateJunction(str(ROOT / "CO"), str(link))
    else:
        link.symlink_to(ROOT / "CO", target_is_directory=True)


def main():
    index = {"CE": build_ce(), "CO": build_co(), "EE": build_sessions("EE"), "EO": build_sessions("EO")}
    write_json("index.json", index)
    link_co_media()
    print({skill: len(items) for skill, items in index.items()})


if __name__ == "__main__":
    main()
