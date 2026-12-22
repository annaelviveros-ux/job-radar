# Job Radar

A job search assistant that runs on your own computer. Every day it reads about 46 public job sources in parallel, drops what cannot work for you, has an LLM score the rest against your profile, and shows the result at **http://127.0.0.1:8765**.

- **Sources:** remote boards (including Idealist, Welcome to the Jungle, Working Nomads, HN "Who is hiring?" and 4 Day Week), company career pages (Greenhouse, Ashby, Lever, Workable, Teamtailor, Rippling), UN / UNESCO / IDB / OECD, academic boards, and Chilean portals you can switch off.
- **Scoring without an API key:** it uses the `claude` or `codex` CLI you are already signed in to.
- **Local web UI:** search, keyboard shortcuts, one-click Fetch, and a Bitácora tab (a logbook of the applications you sent).
- **Optional:** CVs cut only from a fact bank you control, and `/apply`, which fills portal forms in a Playwright browser.

Your profile, tracker, CVs and logins stay in files Git ignores. Scoring sends your profile text and the job posts to the LLM provider you choose.

## Quick start (3 minutes)

You need macOS or Linux, Python 3.9 or newer, and [Claude Code](https://claude.com/claude-code) or the Codex CLI, signed in. The app itself has no Python packages to install.

```sh
git clone https://github.com/annaelviveros-ux/job-radar.git job-radar
cd job-radar
cp config.example.json config.json
```

Edit `config.json`:

1. `profile`: replace the placeholder with plain facts about you: location, degrees, experience, languages, work authorization, target roles, dealbreakers. This is what the LLM scores against, so it matters most.
2. `keywords` and `penalties`: words that raise or lower a job before the LLM sees it. The starter lists suit humanities, education, research and AI-training roles.
3. `geo_allow`: a regular expression for the places you accept. The starter accepts remote, Latin America and Chile.

```sh
python3 jobs.py selftest   # checks the app and your config.json
python3 jobs.py fetch      # reads the sources and scores the jobs
python3 jobs.py serve      # then open http://127.0.0.1:8765
```

Each fetch scores up to `llm_max_jobs_per_run` jobs (400), which counts against your Claude or Codex plan. The first run is the longest. To spend less, lower that number or choose a smaller `llm_model`. To use Codex, set `"llm_cli": "codex"` and change `llm_model` to a Codex model, or delete that line to use the Codex default.

**Shortcuts:** `/` search, `j` / `k` next and previous, `s` save, `x` hide, `o` open the posting, `Esc` clear.

## Settings worth knowing

| Key in `config.json` | What it does |
|---|---|
| `profiles` | The six job categories in the UI, and which CV goes with each |
| `queries`, `academic` | Search terms per board; which academic stages and fields to keep |
| `ats` | Company boards to read. The slug is in the board's address: `jobs.lever.co/<slug>` |
| `relocation`, `relocation_sources` | Sources whose jobs abroad are kept even outside `geo_allow` |
| `spoken_languages`, `unspoken_languages` | Titles that ask for a language you do not speak are dropped |
| `residency_lock`, `unpaid` | Drop posts limited to residents of some countries, and unpaid work |
| `manual_orgs` | Employers you never want auto-applied to, such as former employers. A list of names, or one regular expression |

**If you already have a PhD:** the academic filters drop postdoc and professor titles on every source. Edit `global_stage_block`, `stage_hard_block` and `stage_postdoc_block` under `academic`. Use `"(?!)"` to match nothing; an empty string brings the default back.

## Outside Chile

The app started in Chile, so change these:

1. Set every entry in `chile_sources` to `false`.
2. Rewrite `geo_allow` for your country, for example `"\\b(?:worldwide|anywhere|global|fully remote|united kingdom|london)\\b|^remote$|^$"`. It is compared with lowercase text.
3. In `relocation_sources`, keep only the sources where you would move for a job. If you would not move, set `relocation` to `false`.
4. Edit `residency_lock`. The starter drops "US only", "UK only", "EU only" and "Canada only" posts, so remove your own country.
5. Adjust `ats`, `spoken_languages` and `unspoken_languages`.
6. In `queries`, empty the `getonbrd` and `remotoslatam` lists, which cover Latin America. Himalayas is searched for jobs open to Chile: empty its list too, or change `country=CL` in `src_himalayas` and the UTC offsets in `tz_ok` (`jobs.py`).

Still Chilean in the code: date-only deadlines end at midnight in Santiago (`SANTIAGO` in `jobs.py`), Jobicy also asks for its Latin America list, Idealist, Welcome to the Jungle, Working Nomads, HN and 4 Day Week keep only remote jobs open worldwide, to Latin America or to Chile (HN also keeps remote jobs that name no region), the UI has a Chile tab, and **Login Chrome** opens Chilean portals (`LOGIN_URLS`).

## Optional: run it every day (macOS)

Save this as `~/Library/LaunchAgents/local.jobradar.fetch.plist`, with your real paths:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>local.jobradar.fetch</string>
  <key>ProgramArguments</key><array>
    <string>/usr/bin/caffeinate</string><string>-is</string>
    <string>/usr/bin/python3</string>
    <string>/ABSOLUTE/PATH/TO/job-radar/jobs.py</string><string>fetch</string>
  </array>
  <key>EnvironmentVariables</key><dict>
    <key>PATH</key><string>/ABSOLUTE/PATH/TO/HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin</string>
  </dict>
  <key>StartCalendarInterval</key><dict><key>Hour</key><integer>8</integer><key>Minute</key><integer>30</integer></dict>
  <key>StandardOutPath</key><string>/ABSOLUTE/PATH/TO/job-radar/fetch.log</string>
  <key>StandardErrorPath</key><string>/ABSOLUTE/PATH/TO/job-radar/fetch.log</string>
</dict></plist>
```

```sh
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/local.jobradar.fetch.plist   # start
launchctl bootout gui/$(id -u)/local.jobradar.fetch                                  # stop
```

## Optional: CVs from a fact bank

Every claim in a CV comes from `cv/master_cv.yaml`. `cv/render.sh` refuses a CV that has a number or certified language level the bank does not have, or that is too long.

```sh
brew install poppler pandoc        # pdfinfo and Word copies
cd cv
python3.12 -m venv .venv && .venv/bin/pip install "rendercv[full]"
cp master_cv.example.yaml master_cv.yaml
cp cv_industry_en.example.yaml cv_industry_en.yaml
cp ficha_postulacion.example.md ficha_postulacion.md
./render.sh                        # PDFs in cv/out/, linked from the UI
```

Replace the fictional person with your own facts. Then open Claude Code in this folder and ask: "tailor my CV for <job link or id>".

## Optional: `/apply` (macOS, Google Chrome, Node.js)

`/apply` works through the jobs you saved. It submits portal forms only for jobs marked **Auto-apply**, leaves email applications as Gmail drafts, and prepares only the CV and a checklist for jobs marked **Manual**. It does not pay, solve CAPTCHAs, or accept offers. Set up the CVs first, then:

```sh
cp profile/apply_defaults.example.md profile/apply_defaults.md   # your answers and limits; blank means "ask me"
cp profile/apply-mcp.example.json profile/apply-mcp.json         # replace /ABSOLUTE/PATH/TO/job-radar
mkdir -p profile/private/docs && touch profile/private/apply.env && chmod 600 profile/private/apply.env
python3 jobs.py login            # sign in to your portals once, then quit that Chrome
```

`profile/private/apply.env` holds `RUT=...` (your national ID) and `PW_<PORTAL>=...` lines, only if you want the browser to type them. Email drafts and reply checks use the Gmail connector in Claude Code.

Click **Auto-apply** in the UI, or run `claude --mcp-config profile/apply-mcp.json` and type `/apply`. The button starts Claude with permission to run shell commands unattended, so read `.claude/skills/apply/SKILL.md` first. Automated applications may break a portal's terms: check the ones you use.

## Checks and problems

```sh
python3 jobs.py selftest && node ui/selftest.js
```

`node ui/tests/click-through.mjs` drives the real UI in Chrome. It needs fetched jobs, rendered CVs and at least one saved job with a tailored CV and answers.

- **A source failed:** see `ui/data/runs.json`. Yesterday's jobs from that source are kept.
- **No scores:** the sign-in probably expired. Run `claude setup-token` or `codex login`.

MIT license.
