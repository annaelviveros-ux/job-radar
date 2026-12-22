# Application defaults

Copy to `profile/apply_defaults.md` (ignored by Git) and fill it in. `/apply` reads it for every form. **A blank means "ask me"**: if a form requires that answer, the job is held as NEEDS-YOU.

## Salary
- Full-time, local currency, per month (say gross or net):
- Part-time:
- Contractor, per hour (currency):
- May I answer "negotiable" when the field accepts text? (yes/no):

## Hours and availability
- Maximum hours per week:
- Days or times that never work:
- On-site, hybrid or remote:
- Limits from a scholarship, visa or current job:

## Start date
- Earliest start date:
- Notice period:

## Work authorization, sponsorship and relocation
- Countries where I can work without sponsorship:
- Do I need visa sponsorship elsewhere? (yes/no):
- Would I relocate? Where?:
- Can I invoice as a contractor or be hired through an EOR?:

## Demographic questions
- Default answer (for example "Prefer not to say"):

## Automation boundaries

`jobs.py` gives each job an `apply_mode`. These lists may make a job more cautious, never less.

**1. Auto-apply (portal forms).** `/apply` fills and submits the form:
- Jobs with `apply_mode: auto` that match none of the categories below.

**2. Direct email.** Saved as a Gmail draft, never sent:
- Any posting that asks for the CV by email.

**3. Human-made only.** CV and checklist are prepared; I write the letter and submit it myself:
- Academic and scientific research (PhD, fellowships, research assistant posts).
- AI safety, ethics and policy organizations, and think tanks.
- International organizations and the public sector.
- Universities, and the employers in `manual_orgs` (`config.json`): former employers, people I know.
- Add your own:

**Never automatic, in any category:** payments, CAPTCHAs, timed tests, signatures, accepting offers, background-check or biometric consent.

## Notion logbook (optional)
- Database URL:
- Data source ID:

## Per-job decisions

One line per job when you answer a question from `/apply`: `<job id>: <decision> (<YYYY-MM-DD>)`
