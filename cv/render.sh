#!/bin/sh
# Render CVs to PDF, check them against the fact bank, and publish the indexes the UI reads.
#   ./render.sh                          every cv_*.yaml and tailored/*.yaml
#   ./render.sh tailored/x.yaml          one file (paths from the repo root, cv/tailored/x.yaml, work too)
# Nothing touches out/ unless every render and check passes.
set -e
[ -f "$(dirname "$0")/master_cv.yaml" ] && [ -f "$(dirname "$0")/ficha_postulacion.md" ] || { echo "First copy cv/master_cv.example.yaml to cv/master_cv.yaml and cv/ficha_postulacion.example.md to cv/ficha_postulacion.md, then put your own facts in them."; exit 1; }
# Fixed date so unchanged CVs and covers produce byte-identical PDFs across days (no CV prints a duration to "present")
RENDER_DATE="2026-12-21"
cd "$(dirname "$0")"
STAGE=$(mktemp -d .out.stage.XXXXXX)
trap 'rm -rf "$STAGE"' EXIT
mkdir -p "$STAGE/tailored"
ALL=$#
[ $# -eq 0 ] && set -- cv_*.yaml tailored/*.yaml
for f in "$@"; do
  f="${f#cv/}"
  case "$f" in *.example.yaml) continue;; esac   # fictional starters: copy them without ".example" first
  if [ ! -f "$f" ]; then
    [ "$ALL" -eq 0 ] && continue                # an empty tailored/ leaves the literal glob
    echo "no such file: $f"; exit 1
  fi
  .venv/bin/rendercv render -q --pdf-path "$PWD/$STAGE/${f%.yaml}.pdf" --markdown-path "$PWD/$STAGE/${f%.yaml}.md" "$f" --settings.current_date "$RENDER_DATE" || { echo "FAILED: $f (see the RenderCV error above)"; exit 1; }
  # Word copy for portals that parse PDFs badly: the title line becomes just the name; Spanish CVs get Spanish contact labels.
  # No pipes here: sh has no pipefail, and a failed step must stop the run instead of publishing an empty .docx.
  md="$STAGE/${f%.yaml}.md"
  [ -s "$md" ] || { echo "FAILED: $f (no Markdown; remove dont_generate_markdown from its settings)"; exit 1; }
  ES=''; grep -q '^  language: spanish' "$f" && ES='s/^- Phone:/- Teléfono:/;s/^- Email:/- Correo:/;s/^- Location:/- Ubicación:/;'
  sed "${ES}1s/^# .*/# $(sed -n 's/^  name: //p' "$f" | head -1)/" "$md" > "$md.w" || { echo "FAILED: $f (sed on the Markdown)"; exit 1; }
  # SOURCE_DATE_EPOCH: a fixed timestamp, so unchanged CVs give byte-identical .docx files in git
  SOURCE_DATE_EPOCH=0 pandoc -f markdown -o "$STAGE/${f%.yaml}.docx" "$md.w" || { echo "FAILED: $f (pandoc; brew install pandoc)"; exit 1; }
done
STAGE="$STAGE" .venv/bin/python - <<'PY'
import json, re, subprocess, glob, os
import typst
COVER_TYP = b"""#set page(paper: "a4", margin: 2.5cm)
#set text(size: 11pt)
#text(weight: "bold", size: 13pt, sys.inputs.name) \\
#sys.inputs.contact
#v(1.5em)
#for p in sys.inputs.body.trim().split(regex("\\n\\s*\\n")) { par(p.trim().split("\\n").join(linebreak())) }
"""
from ruamel.yaml import YAML

stage = os.environ["STAGE"]
staged = lambda rel: f"{stage}/{rel}" if os.path.exists(f"{stage}/{rel}") else f"out/{rel}"
pages = lambda p: int(re.search(r"Pages:\s+(\d+)", subprocess.run(["pdfinfo", p], capture_output=True, text=True, check=True).stdout).group(1))
WORDS = {w: str(i) for i, ws in enumerate([(), ("one", "uno", "una"), ("two", "dos"), ("three", "tres"), ("four", "cuatro"), ("five", "cinco"),
         ("six", "seis"), ("seven", "siete"), ("eight", "ocho"), ("nine", "nueve"), ("ten", "diez"), ("eleven", "once"), ("twelve", "doce")]) for w in ws}

def text_of(path):
    """Only what a reader sees: every cv field (headline included) except phone and email; no settings; DOIs removed."""
    cv = YAML(typ="safe").load(open(path))["cv"]
    return re.sub(r"\b10\.\d{4,}/\S+", "", json.dumps({k: v for k, v in cv.items() if k not in ("phone", "email")}, ensure_ascii=False))

def nums(s):
    return set(re.findall(r"\d+", s)) | {WORDS[w] for w in re.findall(r"[a-záéíóú]+", s.lower()) if w in WORDS}

master_sections = YAML(typ="safe").load(open("master_cv.yaml"))["cv"].get("sections", {})
bank_text = text_of("master_cv.yaml")
bank = nums(bank_text)
# Only take CEFR levels from the Languages section (so course titles like A1→A2 never whitelist A1/A2 globally).
cefr_ok = set(re.findall(r"\b[ABC][12]\b", json.dumps(master_sections.get("Languages", []), ensure_ascii=False)))
# Exact parenthetical course titles from Courses and Certificates (e.g. "(Beginner French, A1→A2)") are not language-level claims.
course_cefr_titles = set(re.findall(r"\([^()]*\b[ABC][12]\b[^()]*\)", json.dumps(master_sections.get("Courses and Certificates", []), ensure_ascii=False)))
# counting the bank's own entries is allowed ("seven talks" = 7 items under Presentations)
bank |= {str(len(v)) for v in master_sections.values() if isinstance(v, list)}

def header(path):
    """# key: value lines at the very top of the file, before the first non-comment line."""
    head = {}
    for line in open(path):
        if not line.startswith("#"):
            break
        m = re.match(r"#\s*(job|title|use|max_pages):\s*(.+?)\s*$", line)
        if m: head[m.group(1)] = m.group(2)
    return head

def check(label, text, pdf, cap, bad):
    extra = sorted(nums(text) - bank - {"0", "1"}, key=int)
    if extra: bad.append(f"{label}: numbers not in master_cv.yaml: {', '.join(extra)}")
    cefr_text = text
    for t in course_cefr_titles:
        cefr_text = cefr_text.replace(t, "")
    cefr = sorted(set(re.findall(r"\b[ABC][12]\b", cefr_text)) - cefr_ok)
    if cefr: bad.append(f"{label}: CEFR levels not in master_cv.yaml (certificate needed): {', '.join(cefr)}")
    if pdf is None: return None
    if not os.path.exists(pdf): bad.append(f"{label}: not rendered yet (run ./render.sh {label})"); return None
    if os.path.getmtime(label) > os.path.getmtime(pdf):
        bad.append(f"{label}: PDF is stale (older than {label}) — needs re-rendering (run ./render.sh {label})")
        return None
    n = pages(pdf)
    if n > cap: bad.append(f"{label}: {n} pages, limit {cap}")
    return n

bad, base, tail = [], [], []
for y in sorted(f for f in glob.glob("cv_*.yaml") if not f.endswith(".example.yaml")):
    h = header(y)
    n = check(y, text_of(y), staged(f"{y[:-5]}.pdf"), int(re.match(r"\d+", h.get("max_pages", "2")).group()), bad)
    base.append({"file": f"{y[:-5]}.pdf", "title": h.get("title", y[:-5]), "use": h.get("use", ""), "pages": n})
for y in sorted(glob.glob("tailored/*.yaml")):
    h, slug = header(y), os.path.basename(y)[:-5]
    n = check(y, text_of(y), staged(f"tailored/{slug}.pdf"), int(re.match(r"\d+", h.get("max_pages", "1")).group()), bad)
    extras = {k: f"tailored/{slug}.{k}.md" for k in ("cover", "answers")}
    extras = {k: v if os.path.exists(v) else None for k, v in extras.items()}
    # answers files: only the text below the first "---" holds claims; the checklist above it has deadlines and pay.
    # /apply stamps answers it adds with the date ("(Portal, 2026-12-14)"); a stamp is not a claim.
    for k, v in extras.items():
        if v: check(v, re.sub(r", \d{4}-\d{2}-\d{2}\)", ")", open(v).read().split("\n---\n", 1)[-1]) if k == "answers" else open(v).read(), None, 0, bad)
    if extras["cover"]:                          # portals that want the letter as a file get this PDF
        cv = YAML(typ="safe").load(open(y))["cv"]
        typst.compile(COVER_TYP, output=f"{stage}/tailored/{slug}.cover.pdf", timestamp=1797811200, sys_inputs={
            "name": cv["name"], "contact": " · ".join(str(cv[k]) for k in ("email", "phone", "location") if cv.get(k)),
            "body": re.sub(r"\*+", "", open(extras["cover"]).read())})
    tail.append({"file": f"tailored/{slug}.pdf", "jobs": [j.strip() for j in h.get("job", "").split(",") if j.strip() and j.strip() != "manual"],
                 "title": h.get("title", slug), "pages": n, **extras})
check("ficha_postulacion.md", re.sub(r"\+\d[\d ()-]+", "", open("ficha_postulacion.md").read()), None, 0, bad)  # phone is contact data, not a claim
if bad:
    raise SystemExit("CHECK FAILED, nothing published:\n  " + "\n  ".join(bad))
json.dump(base, open(f"{stage}/index.json", "w"), indent=2, ensure_ascii=False)
json.dump(tail, open(f"{stage}/tailored/index.json", "w"), indent=2, ensure_ascii=False)
for t in tail:                                   # the UI serves out/ only
    for k in ("cover", "answers"):
        if t[k]: open(f"{stage}/{t[k]}", "w").write(open(t[k]).read())
os.makedirs("out/tailored", exist_ok=True)
# publish atomically per file only after every render and check passed (PDFs and covers before indexes)
COVER_PDF = lambda t: t["file"][:-4] + ".cover.pdf"
DOCX = lambda f: f[:-4] + ".docx"
for rel in ([b["file"] for b in base] + [t["file"] for t in tail] + [DOCX(x["file"]) for x in base + tail] + [COVER_PDF(t) for t in tail if t["cover"]] +
            [t[k] for t in tail for k in ("cover", "answers") if t[k]] + ["index.json", "tailored/index.json"]):
    if os.path.exists(f"{stage}/{rel}"):
        os.replace(f"{stage}/{rel}", f"out/{rel}")
# a deleted tailored CV must not stay downloadable from the UI
keep = {t["file"] for t in tail} | {DOCX(t["file"]) for t in tail} | {t[k] for t in tail for k in ("cover", "answers") if t[k]} | {COVER_PDF(t) for t in tail if t["cover"]}
for p in glob.glob("out/tailored/*.pdf") + glob.glob("out/tailored/*.md") + glob.glob("out/tailored/*.docx"):
    if p[len("out/"):] not in keep:
        os.remove(p)
open("out/ficha_postulacion.md.tmp", "w").write(open("ficha_postulacion.md").read())   # the UI's "Prepare application" panel reads it
os.replace("out/ficha_postulacion.md.tmp", "out/ficha_postulacion.md")
print(f"{len(base)} base CVs, {len(tail)} tailored CVs, all checks passed")
PY
