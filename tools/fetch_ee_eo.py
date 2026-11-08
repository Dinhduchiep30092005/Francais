"""Tải đề Expression écrite (EE) và Production/Expression orale (EO) "Sujets d'actualité" từ tcfmentor.com.

Chỉ có đề — không có bài mẫu/đáp án. Session mới nhất công khai (curl tải được); các session cũ
chỉ cho thành viên → lưu trước bằng tools/tcfmentor_ee_eo.js (chạy trong Chrome đã đăng nhập).

    uv run --no-project --with beautifulsoup4 python -I tools/fetch_ee_eo.py

- HTML gốc  -> data/EE/<slug>.html, data/EO/<slug>.html   (bỏ qua nếu đã có)
- Markdown  -> EE/session-YYYY-MM-<mois>.md, EO/session-YYYY-MM-<mois>.md
"""
import re
import subprocess
import sys
import time
from pathlib import Path
from urllib.parse import urljoin, urlparse

from bs4 import BeautifulSoup, NavigableString

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(r"D:\Francais")
BASE = "https://tcfmentor.com"
LISTINGS = {
    "EE": "/expression-ecrite-tcf-canada-preparation/",
    "EO": "/production-orale-tcf-canada-preparation/",
}
MOIS = ["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout",
        "septembre", "octobre", "novembre", "decembre"]
DELAY = 3  # giây giữa các request


def fetch(url):
    r = subprocess.run(["curl", "-sS", "-f", "--max-time", "60", url], capture_output=True, check=True)
    return r.stdout.decode("utf-8")


def session_urls(kind):
    soup = BeautifulSoup(fetch(BASE + LISTINGS[kind]), "html.parser")
    urls = []
    for a in soup.select("a[href]"):
        if re.match(r"Commencer l", a.get_text(strip=True), re.I):
            u = urljoin(BASE, a["href"])
            if u not in urls:
                urls.append(u)
    return urls


BLOCK = {"h1", "h2", "h3", "h4", "h5", "h6", "p", "li"}
SKIP = re.compile(r"^(www\.tcfmentor\.com|\*\* ?Rédigez votre texte.*)$", re.I)


def norm(t):
    return " ".join(t.replace("\u200b", "").split())


def blocks(panel):
    """Các khối văn bản theo thứ tự xuất hiện (h*, p, li, hoặc div có chữ trực tiếp)."""
    out = []
    for el in panel.find_all(True):
        if any(id(p) in out_set for p in el.parents):
            continue
        direct = any(isinstance(c, NavigableString) and c.strip() for c in el.children)
        if el.name in BLOCK or (el.name == "div" and direct):
            t = norm(el.get_text(" "))
            if t and not SKIP.match(t):
                out.append(t)
                out_set.add(id(el))
    return out


out_set = set()


def to_markdown(kind, html, url):
    soup = BeautifulSoup(html, "html.parser")
    for t in soup.select("script,style,a.elementor-button"):
        t.decompose()
    tabs = [norm(t.get_text()) for t in soup.select('[role="tab"]')]
    panels = soup.select('[role="tabpanel"]')
    title = ""
    md = []
    for i, panel in enumerate(panels, 1):
        out_set.clear()
        lines = blocks(panel)
        body = []
        for t in lines:
            if not title and re.search(r"Session \w+ \d{4}", t):
                title = t
                continue
            if re.fullmatch(r"\d+ tâches|\d+ min", t) or re.search(r"Session \w+ \d{4}", t):
                continue
            if re.fullmatch(r"Combinaison \d+", t):
                body.append(f"## {t}")
            elif re.fullmatch(r"Tâche \d", t):
                body.append(f"### {t}")
            elif re.fullmatch(r"[\d\s–-]+(Mots|Secondes)", t) and body and body[-1].startswith("### "):
                body[-1] += f" ({t})"
            elif t.upper().startswith("TEMPS SUGG"):
                body.append(f"*{t.replace('  ', ' ')}*")
            elif re.fullmatch(r"Document \d+ ?:?", t):
                body.append(f"**{t}**")
            else:
                body.append(t)
        if not any(b.startswith("## ") for b in body):
            body.insert(0, f"## Combinaison {tabs[i - 1] if i <= len(tabs) else i}")
        md += body
    m = re.search(r"Session (\w+) (\d{4})", title)
    mois = m.group(1).lower().replace("é", "e").replace("û", "u") if m else "inconnu"
    year = m.group(2) if m else "0000"
    name = "Expression écrite" if kind == "EE" else "Production orale"
    text = "\n\n".join([f"# {name} – {title or url}", f"Nguồn: {url}", *md]) + "\n"
    month = MOIS.index(mois) + 1 if mois in MOIS else 0
    return f"session-{year}-{month:02d}-{mois}.md", text, len(panels)


def main():
    for kind in ("EE", "EO"):
        raw_dir = ROOT / "data" / kind
        md_dir = ROOT / kind
        raw_dir.mkdir(parents=True, exist_ok=True)
        md_dir.mkdir(parents=True, exist_ok=True)
        urls = session_urls(kind)
        print(f"{kind}: {len(urls)} session")
        time.sleep(DELAY)
        for url in urls:
            slug = urlparse(url).path.strip("/").split("/")[-1]
            raw = raw_dir / f"{slug}.html"
            if not raw.exists():
                raw.write_text(fetch(url), encoding="utf-8")
                time.sleep(DELAY)
            html = raw.read_text(encoding="utf-8")
            if "pmpro_content_message" in html or 'role="tabpanel"' not in html:
                print(f"  ✘ {slug}: trang bị khoá (chỉ cho thành viên) → lưu lại bằng tools/tcfmentor_ee_eo.js")
                continue
            fname, text, n = to_markdown(kind, html, url)
            (md_dir / fname).write_text(text, encoding="utf-8", newline="\n")
            print(f"  {fname}: {n} combinaisons, {text.count('### Tâche')} tâches  <- {slug}")


if __name__ == "__main__":
    main()
