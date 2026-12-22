---
name: tailor-cv
description: Build a tailored one-page CV (and a short cover letter) for one specific job posting, cut only from the verified fact bank. Use whenever the user asks to tailor, adapt or prepare a CV or cover letter for a job, "prepara el CV para este trabajo", pastes a job link or text, names a job from the radar, or asks to prepare CVs for their saved jobs.
---

# Tailor a CV to one job

Goal: the CV a careful recruiter for THIS employer would shortlist, built only from true facts.

## Inputs
- The job: an id from `ui/data/jobs.json` (e.g. `getonbrd:12345`), a URL (fetch the page), or pasted text.
  "My saved jobs" = ids in `ui/data/status.json` with state `saved` that have no entry in `cv/out/tailored/index.json`.
- Fact bank (the ONLY source of claims): `cv/master_cv.yaml`, including its rules at the top.
- `profile/evidence/*.md`, if you keep any, is context only (why a fact matters, sources). Anything there that is not in `master_cv.yaml` is off-limits, and its "do not put on a CV" lists are binding.
- Employer norms: `profile/employers.md`, if you wrote one (find the category of this employer; follow its "lead with / drop" and format rows).
- Automation boundaries: `profile/apply_defaults.md` (`Automation boundaries`) defines whether a job is **auto-apply** or **human-made only (manual)**. Check this before writing prose.

## Steps
1. Read the posting. Write down (for yourself) its must-haves, nice-to-haves, the 8–12 exact terms it uses, language (ES/EN), and seniority. Stop and tell the user (no CV) if it requires a work authorization or residency the user's `profile` in `config.json` does not show (and offers no sponsorship), if its application deadline has passed, or if the candidate misses a hard minimum ("imprescindible", "excluyente", "no negociable", a required degree or years of experience the bank does not show).
1b. Name the ATS from the apply URL (or the saved page's HTML: script/asset hosts, generator meta): `myworkdayjobs.com` = Workday, `successfactors.*` / `jobs.sap.com` / `career?company=` = SAP SuccessFactors, `hiringroom.com` = HiringRoom, `greenhouse.io`, `lever.co`, `ashbyhq.com`, `workable.com`, `teamtailor.com`, `smartrecruiters.com`, `taleo.net`, `icims.com`, `buk.cl`, `trabajando.cl`, `empleospublicos.cl`. Put it in the answers.md checklist. What differs by ATS: Workday, SuccessFactors and Taleo parse the CV into form fields (account per company; check every parsed field, dates as MM/YYYY), HiringRoom and Greenhouse/Lever/Ashby let recruiters search and filter by keywords and knockout questions, so the post's exact terms in the profile and skills line (step 4) matter most there. The rendered PDF is single-column and `render.sh` also writes a `.docx` copy next to it; never add hidden text, keyword stuffing or a photo (bank rule) to game a ranking.
2. Find the employer's category (in `profile/employers.md` if it exists, else from the posting and the employer's site). Note what it screens for and its CV format (1 page industry; up to 3 pages academic; the CV language follows the posting's language).
3. Pick the closest base among the `cv/cv_*.yaml` files that exist (never an `.example.yaml`). Suggested set: `cv_ai_en` (AI training/evaluation), `cv_edtech_en` (learning design, edtech), `cv_docente_es` (schools, teaching), `cv_consultoria_es` (training, consulting, public sector, coordination), `cv_industry_en` / `cv_industry_es` (other non-academic), `cv_academic_en` / `cv_academic_es` (research, PhD). Copy it to `cv/tailored/<slug>.yaml` where slug = `company-role` in lowercase-kebab (max 40 chars).
4. Edit the copy:
   - Header comments at the top (required, read by render.sh and the UI):
     ```
     # job: <job id from jobs.json, or "manual">
     # title: <Role>, <Company>
     # max_pages: 1
     ```
     (`max_pages: 3` only for academic posts.)
   - Fix relative paths in `settings`: `design: ../design.yaml`, `output_folder: ../.build`, `pdf_path: ../out/tailored/<slug>.pdf`.
   - Profile (3 lines max): mirror the post's own words for things the candidate truly has. Name the role.
   - Reorder sections and bullets so the most relevant evidence is in the top third of the page.
   - Rephrase bullets with the posting's vocabulary ONLY where the fact supports it (e.g. "focus groups" → "qualitative user research" is fine for UX; "led a team" is not, unless the bank says so).
   - Drop what this employer does not care about (e.g. an unrelated teaching job for an AI-trainer post) to keep one page.
   - Skills line: exact keywords from the post that the bank supports. Never list a skill the bank does not show.
   - Section headings (non-academic CVs; academic CVs keep academic headings): parsers find sections by their heading words, so every experience heading contains "Experience" / "Experiencia" ("Teaching Experience", "Experiencia en coordinación"); the others are Profile, Education, Skills, Publications (Perfil, Formación académica, Competencias, Publicaciones). Never a heading with only a creative label ("Companies", "Docencia", "Writing and Outreach").
   - Dates: years for roles a year or longer ("2024–2026", "2026–present"); month and year only for shorter stints ("Apr–Jun 2024"). Never add a month the bank does not give.
5. Every claim must trace to `master_cv.yaml`. No new numbers, titles, tools, dates, or levels. Languages exactly as in the bank (no CEFR unless certified). If the post needs something the candidate lacks, leave it out and tell the user in your reply.
   Qualifiers survive every cut: software made with AI coding agents was "built by directing AI coding agents" (never "programmed" or "engineered"); "accepted", "in design", "in progress", "result pending", "under evaluation" stay attached to their items.
6. Cover letter (auto-apply jobs only, or if the user explicitly asked for a cover letter): `cv/tailored/<slug>.cover.md`, in the posting's language, 150–220 words, three paragraphs: why this employer/role (one specific detail from the post or the employer's site), two pieces of matching evidence from the bank, location and contracting status, as `profile/apply_defaults.md` states them. Never promise hours, full-time availability or a start date: the user decides those (a scholarship, visa or current job may limit paid work). Plain words; no "I am thrilled", no em dashes, no invented enthusiasm about things not in the post. **Skip this file for human-made/manual-tier jobs** (per `profile/apply_defaults.md`): leave cover letters, statements, and essays for the user to write in their own voice.
6b. Form answers / checklist: `cv/tailored/<slug>.answers.md`, in the posting's language. First a 5-line checklist: where to apply (URL, portal, whether an account is needed), deadline, files to attach (PDF, cover, transcripts with the ID redacted), automation tier (`manual` + why, or `auto`), and the fields the user fills alone (national ID, salary expectation, availability, start date). Then a line with only `---` (render.sh checks numbers only below it; ALWAYS include `---` even when nothing follows it). For **auto-apply jobs**, add draft answers below `---` to the screening questions the posting or portal asks, or the usual ones if unknown ("why this role", "relevant experience", "tool X experience"), each under 120 words, same rules as the cover letter. For **human-made/manual-tier jobs**, leave below `---` empty (no drafted essays or screening prose unless explicitly requested). Fixed fields (contact, education, jobs, languages) come from `cv/ficha_postulacion.md`: do not repeat them.
7. Audit all three files claim by claim: for each sentence of the CV, the cover letter and the answers, point to the line of `master_cv.yaml` it comes from. Check every number against the specific claim it describes in `master_cv.yaml` (the render guard only checks that the number exists somewhere). Delete any sentence you cannot point to.
8. Render and check: `cv/render.sh tailored/<slug>.yaml`. It fails, and publishes nothing, if the CV exceeds its page limit or the CV or cover letter contains a number or CEFR level not in the fact bank. Fix and rerun until it passes. Then `pdftotext cv/out/tailored/<slug>.pdf - | head -60` to read it as an ATS would.
9. Saving a job queues it for `/apply`, so mark it saved only if the user asked to apply to it or to save it: `curl -s -X POST localhost:8765/api/status -H 'content-type: application/json' -d '{"id":"<id>","state":"saved"}'`.
10. Reply with: link to the PDF, cover letter and form answers, the 3 biggest changes vs. the base CV, gaps the post asks for that the candidate lacks, and any screening question you expect. Submitting is the `apply` skill's job, not this one.

## New facts
If the user mentions something they did that is not in `master_cv.yaml`, add it there first (with a `# source:` comment), then use it. Never add a fact from guesswork.
