// node ui/selftest.js — checks which CV the inbox suggests for a job (cvFor in app.js)
process.env.TZ = 'America/Santiago';   // row chips count Chile calendar days; set before any date is read
const s = require('fs').readFileSync(__dirname + '/app.js', 'utf8');
let tailored = [], cvs = ['cv_ai_en', 'cv_edtech_en', 'cv_docente_es', 'cv_consultoria_es', 'cv_academic_en', 'cv_academic_es', 'cv_industry_en', 'cv_industry_es'].map((n) => ({ file: n + '.pdf', title: n }));
const cvFor = eval(s.slice(s.indexOf('const isSpanish'), s.indexOf('const cap =')) + ';cvFor');
const T = (title, text) => cvFor({ id: 'x', title, text })?.file;
const ok = (a, b) => { if (a !== b) throw new Error(`${a} != ${b}`); };
const EN = 'the and with for you', ES = 'de la el para con';
ok(T('Religion Specialist – Freelance AI Trainer Project', EN), 'cv_ai_en.pdf');
ok(T('Profesor de Filosofía', ES), 'cv_docente_es.pdf');
ok(T('Philosophy Teacher, IB', EN), 'cv_edtech_en.pdf');
ok(T('1201 - Program Manager', EN), 'cv_industry_en.pdf');   // no Spanish CV for an English post
ok(T('Diseño instruccional', ES), 'cv_industry_es.pdf');     // no English CV for a Spanish post
ok(T('UX Research Expert', EN), 'cv_industry_en.pdf');
ok(T('Asistente de Investigación', ES), 'cv_academic_es.pdf');
ok(T('PhD Student (LLM Evaluation)', EN), 'cv_academic_en.pdf');   // an explicit academic title beats the AI archetype
ok(T('Content Moderator', EN), 'cv_industry_en.pdf');
tailored = [{ jobs: ['x'], file: 'tailored/a.pdf' }]; ok(T('Anything', ''), 'tailored/a.pdf');
const COLS = ['saved', 'applied', 'interview', 'offer']; let status = {};
const stateOf = (id) => status[id]?.state || 'new';
const { blocked, isClosed, applyModeOf } = eval(s.slice(s.indexOf('const blocked'), s.indexOf('const fit =')) + ';({ blocked, isClosed, applyModeOf })');
ok(blocked({ id: 'r', eligibility: 'REJECT' }), true);
status = { r: { state: 'saved' } }; ok(blocked({ id: 'r', eligibility: 'REJECT' }), true);    // REJECT stays blocked even when saved
status = { r: { state: 'applied' } }; ok(blocked({ id: 'r', eligibility: 'REJECT' }), true);  // REJECT stays blocked even when applied
ok(blocked({ id: 'z', eligibility: 'LIKELY_ELIGIBLE' }), false);
const { sourceStatus, runTotals } = eval(s.slice(s.indexOf('const num ='), s.indexOf('const single =')) + ';({ sourceStatus, runTotals })');
ok(sourceStatus({ ok: true, kept: 5, fetched: 100 }).text, '5 of 100');
ok(sourceStatus({ ok: true, kept: 5, fetched: 100 }).warn, false);
ok(sourceStatus({ ok: false, fetched: 0, carried: 3, error: 'down' }).text, 'Failed (3 carried)');
ok(sourceStatus({ ok: false, fetched: 0, carried: 3, error: 'down' }).warn, true);
const pf = sourceStatus({ ok: true, kept: 2, fetched: 50, carried: 1, feeds: { UNESCO: { ok: false, error: '500' }, IDB: { ok: true, fetched: 50 } } });
ok(pf.text, '2 of 50 (1 feed failed, 1 carried)');
ok(pf.warn, true);
ok(pf.detail, 'Failed feeds: UNESCO');
// one fresh + one carried job: never "2 of 1" or negative dropped count
ok(sourceStatus({ ok: true, fetched: 1, kept: 1, carried: 1, feeds: { UNESCO: { ok: false, error: '500' }, IDB: { ok: true, fetched: 1 } } }).text, '1 of 1 (1 feed failed, 1 carried)');
const rt = runTotals({ sources: {
  orgs: { ok: true, fetched: 1, kept: 1, carried: 1, feeds: { UNESCO: { ok: false, error: '500' }, IDB: { ok: true, fetched: 1 } } },
} });
ok(rt.read, 1);
ok(rt.kept, 1);
ok(rt.dropped, 0);
ok(rt.carried, 1);
ok(rt.note, '1 feed failed, 1 carried');
const rt2 = runTotals({ sources: {
  jobicy: { ok: true, fetched: 1, kept: 1 },
  himalayas: { ok: false, fetched: 0, kept: 0, carried: 1, error: 'down' },
} });
ok(rt2.read, 1);
ok(rt2.kept, 1);
ok(rt2.dropped, 0);
ok(rt2.carried, 1);
ok(rt2.note, '1 source failed, 1 carried');
// closed and REJECT jobs stay out of inbox, suggestions and highlights, but render in pipeline columns with escaped labels
const single = () => false;
let openId = null, start = 0;
const ui = eval(
  s.slice(s.indexOf('const esc ='), s.indexOf('const NAMES')) +
  s.slice(s.indexOf('const NEXT ='), s.indexOf('const LS =')) +
  s.slice(s.indexOf('const REMOTE_BOARDS'), s.indexOf('const shortTitle')) +
  s.slice(s.indexOf('const cap ='), s.indexOf('const num =')) +
  s.slice(s.indexOf('function matches'), s.indexOf('async function setState')) +
  ';({ matches, bestFits, highlights, boardCard, openJob, nextCutoffDelay })'
);
const closedSaved = { id: 'c1', title: '<b>Role</b>', company: 'Co & Co', location: 'Worldwide', source: 'himalayas', closed: true };
const closedNew = { id: 'c2', title: 'Old Role', company: 'Co', location: 'Worldwide', source: 'himalayas', closed: true };
const openNew = { id: 'o1', title: 'Open Role', company: 'Co', location: 'Worldwide', source: 'himalayas' };
const rejectSaved = { id: 'rj1', title: '<US> Role', company: 'Acme & Co', location: 'Worldwide', source: 'himalayas', eligibility: 'REJECT' };
const rejectClosed = { id: 'rj2', title: 'Closed US Role', company: 'Acme', location: 'Worldwide', source: 'himalayas', eligibility: 'REJECT', closed: true };
status = {
  c1: { state: 'saved', at: new Date().toISOString() },
  rj1: { state: 'saved', at: new Date().toISOString() },
  rj2: { state: 'applied', at: new Date().toISOString() },
};
ok(ui.matches(closedSaved, 'all'), false);
// new Chilean boards count as Chile even when the card names no place
ok(ui.matches({ id: 'cl1', title: 'Beca de Doctorado', company: 'ANID', location: '', source: 'anid' }, 'chile'), true);
ok(ui.matches({ id: 'cl2', title: 'Profesor/a', company: 'Colegio', location: 'Remoto', source: 'talentoalaula' }, 'remote'), true);
// international remote boards: whole-board remote, except the two that also list on-site Chile posts
for (const source of ['wttj', 'workingnomads', 'hn_hiring']) ok(ui.matches({ id: source, title: 'Editor', company: 'Co', location: '', source }, 'remote'), true);
for (const source of ['idealist', 'fourdayweek']) {
  ok(ui.matches({ id: source, title: 'Editor', company: 'Co', location: 'Remote, Worldwide', source }, 'remote'), true);
  ok(ui.matches({ id: source, title: 'Editor', company: 'Co', location: 'Santiago, Chile', source }, 'remote'), false);
  ok(ui.matches({ id: source, title: 'Editor', company: 'Co', location: 'Santiago, Chile', source }, 'chile'), true);
}
const labels = eval(s.slice(s.indexOf('const NAMES'), s.indexOf('\n', s.indexOf('const ABOUT'))) + ';({ NAMES, ABOUT })');
for (const k of ['idealist', 'wttj', 'workingnomads', 'hn_hiring', 'fourdayweek']) ok(!!(labels.NAMES[k] && labels.ABOUT[k]), true);
ok(ui.matches(closedSaved, 'remote'), false);
ok(ui.matches(closedNew, 'all'), false);
ok(ui.matches(openNew, 'all'), true);
ok(ui.matches(rejectSaved, 'all'), false);
ok(ui.matches(rejectSaved, 'remote'), false);
ok(ui.matches(rejectSaved, 'hidden'), false);
ok(ui.bestFits([closedNew, rejectSaved, openNew]).map((j) => j.id).join(','), 'o1');
ok(ui.highlights([closedSaved, rejectSaved, openNew]).map((j) => j.id).join(','), 'o1');
const card = ui.boardCard(closedSaved, 'saved');
ok(card.includes('<span class="pl-closed">Closed</span>'), true);
ok(card.includes('&lt;b&gt;Role&lt;/b&gt;'), true);
ok(card.includes('Co &amp; Co'), true);
const rjCard = ui.boardCard(rejectSaved, 'saved');
ok(rjCard.includes('<span class="pl-closed">Not eligible</span>'), true);
ok(rjCard.includes('&lt;US&gt; Role'), true);
ok(rjCard.includes('Acme &amp; Co'), true);
ok(rjCard.includes('Closed'), false);
const bothCard = ui.boardCard(rejectClosed, 'applied');
ok(bothCard.includes('<span class="pl-closed">Closed</span>') && bothCard.includes('<span class="pl-closed">Not eligible</span>'), true);
ok(ui.boardCard(openNew, 'saved').includes('Closed'), false);
ok(ui.boardCard({ ...openNew, apply_mode: 'manual' }, 'saved').includes('Manual'), true);
ok(ui.boardCard({ ...openNew, apply_mode: 'email_draft' }, 'saved').includes('Email draft'), true);
ok(ui.matches(rejectClosed, 'applied'), true);
ok(ui.matches(closedSaved, 'applied'), false);
ok(ui.boardCard(openNew, 'saved').includes('Not eligible'), false);
// render-time cutoff: 16:00Z is open at 15:59Z and closed at 16:01Z across inbox, detail pane, suggestions, highlights, hero, and pipeline
const cutoffJob = { id: 'ct1', title: 'Cutoff Role', company: 'Co', location: 'Worldwide', source: 'himalayas', cutoff: '2026-12-02T16:00:00Z', fit: 80, text: 'Hello' };
const dom = {
  '[data-open]': { dataset: {}, innerHTML: '', scrollHeight: 100, clientHeight: 200, scrollTop: 0 },
  '[data-text]': { textContent: '', hidden: false },
  '[data-more]': { hidden: false },
  '[data-hero-rows]': { innerHTML: 'placeholder' },
  '[data-close-top]': { innerHTML: 'placeholder' },
};
const paneTest = eval(
  '((dom) => { const $ = (sel) => dom[sel] || null, $$ = () => []; let jobs = [], lastRun = null, serverOk = true, openId = null, start = 0, prepId = null;' +
  s.slice(s.indexOf('const esc ='), s.indexOf('const LS =')) +
  s.slice(s.indexOf('const blocked ='), s.indexOf('const single =')) +
  'const single = () => false;' +
  s.slice(s.indexOf('function matches'), s.indexOf('async function setState')) +
  s.slice(s.indexOf('function excerpt'), s.indexOf('function renderBoard')) +
  s.slice(s.indexOf('function renderHighlights'), s.indexOf('function renderRun')) +
  'return { set: (xs, id) => { jobs = xs; openId = id; }, renderOpen, renderHighlights }; })'
)(dom);
const realNow = Date.now;
// closing chip: calendar days in local (Chile) time to the exact close instant; 02:59:59Z is 23:59:59 the day before in Chile
{ const { closesIn } = eval(s.slice(s.indexOf('const midnight'), s.indexOf('const shortSalary')) + ';({ closesIn })');
  const was = Date.now; Date.now = () => Date.parse('2026-12-07T15:00:00Z');   // 12:00 in Santiago
  try {
    ok(closesIn('2026-12-08T02:59:59+00:00').text, 'closes today');
    ok(closesIn('2026-12-09T02:59:59+00:00').text, 'closes tomorrow');
    ok(closesIn('2026-12-12T02:59:59+00:00').text, 'closes in 4 days'); ok(closesIn('2026-12-12T02:59:59+00:00').soon, true);
    ok(closesIn('2026-12-15T02:59:59+00:00').soon, false);
    ok(closesIn('2027-01-16T02:59:59.999999+00:00').text, 'closes 15 Jan');
  } finally { Date.now = was; } }
try {
  Date.now = () => Date.parse('2026-12-02T15:59:00Z');
  ok(isClosed(cutoffJob), false);
  ok(ui.matches(cutoffJob, 'all'), true);
  ok(ui.bestFits([cutoffJob]).length, 1);
  ok(ui.highlights([cutoffJob]).length, 1);
  ok(ui.openJob([cutoffJob], [cutoffJob], 'ct1')?.id, 'ct1');
  ok(ui.nextCutoffDelay([cutoffJob]), 61000);
  ok(ui.boardCard(cutoffJob, 'saved').includes('Closed'), false);
  paneTest.set([cutoffJob], 'ct1');
  paneTest.renderHighlights();
  paneTest.renderOpen([cutoffJob]);
  ok(dom['[data-hero-rows]'].innerHTML.includes('Cutoff Role'), true);
  ok(dom['[data-close-top]'].innerHTML.includes('Cutoff Role'), true);
  ok(dom['[data-open]'].innerHTML.includes('Open the posting'), true);
  // data-open-full shows the entire post without truncating even when scrollHeight > clientHeight
  const longJob = { ...cutoffJob, text: 'A '.repeat(400) };
  paneTest.set([longJob], 'ct1');
  dom['[data-open]'].dataset = { openFull: '' };
  dom['[data-open]'].scrollHeight = 900;
  dom['[data-more]'].hidden = false;
  paneTest.renderOpen([longJob]);
  ok(dom['[data-more]'].hidden, true);
  ok(dom['[data-text]'].textContent.length > 500, true);
  dom['[data-open]'].dataset = {};
  dom['[data-open]'].scrollHeight = 100;
  paneTest.set([cutoffJob], 'ct1');
  Date.now = () => Date.parse('2026-12-02T16:00:00.000Z');
  const laterCutoffJob = { ...cutoffJob, id: 'ct2', cutoff: '2026-12-02T16:05:00.000Z' };
  ok(isClosed(cutoffJob), true);
  ok(ui.matches(cutoffJob, 'all'), false);
  ok(ui.bestFits([cutoffJob]).length, 0);
  ok(ui.highlights([cutoffJob]).length, 0);
  ok(ui.openJob([cutoffJob], [], 'ct1'), null);
  ok(ui.nextCutoffDelay([cutoffJob]), null);
  ok(ui.nextCutoffDelay([cutoffJob, laterCutoffJob]), 301000);
  ok(ui.boardCard(cutoffJob, 'saved').includes('<span class="pl-closed">Closed</span>'), true);
  Date.now = () => Date.parse('2026-12-02T15:59:59.999Z');
  ok(isClosed(cutoffJob), false);
  ok(ui.nextCutoffDelay([cutoffJob]), 1001);
  Date.now = () => Date.parse('2026-12-02T16:01:00Z');
  ok(isClosed(cutoffJob), true);
  ok(ui.matches(cutoffJob, 'all'), false);
  ok(ui.bestFits([cutoffJob]).length, 0);
  ok(ui.highlights([cutoffJob]).length, 0);
  ok(ui.openJob([cutoffJob], [], 'ct1'), null);
  ok(ui.openJob([cutoffJob, openNew], [openNew], 'ct1')?.id, 'o1');
  ok(ui.nextCutoffDelay([cutoffJob]), null);
  ok(ui.boardCard(cutoffJob, 'saved').includes('<span class="pl-closed">Closed</span>'), true);
  paneTest.set([cutoffJob], 'ct1');
  paneTest.renderHighlights();
  paneTest.renderOpen([]);
  ok(dom['[data-hero-rows]'].innerHTML.includes('Cutoff Role'), false);
  ok(dom['[data-close-top]'].innerHTML.includes('Cutoff Role'), false);
  ok(dom['[data-open]'].innerHTML.includes('Cutoff Role'), false);
  ok(dom['[data-open]'].innerHTML.includes('Open the posting'), false);
} finally {
  Date.now = realNow;
}
// inbox list paging: PAGE rows per page, clamps start to last valid page, handles empty list
const ldom = {
  '[data-list]': { innerHTML: '', scrollTop: 42 },
  '[data-range]': { textContent: '' },
  '[data-page="prev"]': { disabled: false },
  '[data-page="next"]': { disabled: false },
};
const listTest = eval(
  '((dom) => { const $ = (sel) => dom[sel] || null, $$ = (sel) => sel === "[data-page]" ? [dom[\'[data-page="prev"]\'], dom[\'[data-page="next"]\']] : []; let jobs = [], filter = "all", openId = null, start = 0; const openCompanies = new Set();' +
  s.slice(s.indexOf('const esc ='), s.indexOf('const LS =')) +
  s.slice(s.indexOf('const PAGE ='), s.indexOf('let cvs =')) +
  s.slice(s.indexOf('const blocked ='), s.indexOf('const single =')) +
  s.slice(s.indexOf('function matches'), s.indexOf('async function setState')) +
  s.slice(s.indexOf('function renderList'), s.indexOf('function excerpt')) +
  'return { PAGE, openCompanies, run: (xs, st = 0) => { jobs = xs; start = st; const shown = renderList(); return { start, shown, html: dom["[data-list]"].innerHTML, rows: (dom["[data-list]"].innerHTML.match(/class="ib-row"/g) || []).length, range: dom["[data-range]"].textContent, prev: dom[\'[data-page="prev"]\'].disabled, next: dom[\'[data-page="next"]\'].disabled, scroll: dom["[data-list]"].scrollTop }; } }; })'
)(ldom);
const many = Array.from({ length: 177 }, (_, i) => ({ id: `j${i}`, title: `Role ${i}`, company: `Co ${i}`, location: 'Worldwide', source: 'himalayas', fit: 80 }));
status = {};
ok(listTest.PAGE, 100);
const p1 = listTest.run(many, 0);
ok(p1.rows, 100); ok(p1.range, '1–100 of 177'); ok(p1.prev, true); ok(p1.next, false); ok(p1.scroll, 42);
const p2 = listTest.run(many, 100);
ok(p2.rows, 77); ok(p2.range, '101–177 of 177'); ok(p2.prev, false); ok(p2.next, true);
const clamped = listTest.run(many, 300);
ok(clamped.start, 100); ok(clamped.rows, 77); ok(clamped.range, '101–177 of 177');
const empty = listTest.run([], 100);
ok(empty.start, 0); ok(empty.rows, 0); ok(empty.range, ''); ok(empty.prev, true); ok(empty.next, true);
// per-company cap (max 3 per company, tracked never hidden, inline expand button) and variants badge
const coJobs = [
  { id: 'm1', title: 'Role 1', company: 'Mercor & Co', location: 'Worldwide', source: 'himalayas', fit: 90, variants: 4 },
  { id: 'm2', title: 'Role 2', company: 'Mercor & Co', location: 'Worldwide', source: 'himalayas', fit: 85, variants: 1 },
  { id: 'm3', title: 'Role 3', company: 'Mercor & Co', location: 'Worldwide', source: 'himalayas', fit: 80 },
  { id: 'm4', title: 'Role 4', company: 'Mercor & Co', location: 'Worldwide', source: 'himalayas', fit: 75 },
  { id: 'm5', title: 'Role 5', company: 'Mercor & Co', location: 'Worldwide', source: 'himalayas', fit: 70 },
  { id: 'm6', title: 'Role 6 (Saved)', company: 'Mercor & Co', location: 'Worldwide', source: 'himalayas', fit: 65 },
  { id: 'o1', title: 'Other Role', company: 'OtherCo', location: 'Worldwide', source: 'himalayas', fit: 60 },
];
status = { m6: { state: 'saved' } };
listTest.openCompanies.clear();
const cap1 = listTest.run(coJobs, 0);
ok(cap1.rows, 5);   // 3 Mercor + 1 saved Mercor + 1 OtherCo
ok(cap1.shown.map((j) => j.id).join(','), 'm1,m2,m3,m6,o1');
const coKeyAttr = (cap1.html.match(/data-co-more="([^"]*mercor &amp; co)"/) || [])[1];
ok(Boolean(coKeyAttr), true);   // grouped view keys the cap per profile group: "<profile>:mercor & co"
ok(cap1.html.includes('2 more from Mercor &amp; Co'), true);
ok(cap1.html.includes('· 4 variants'), true);
ok(cap1.html.includes('1 variants'), false);
listTest.openCompanies.add(coKeyAttr.replace(/&amp;/g, '&'));
const cap2 = listTest.run(coJobs, 0);
ok(cap2.rows, 7);
ok(cap2.html.includes('data-co-more='), false);
listTest.openCompanies.clear();
status = {};
// profile separation: filtering by profile, grouping headers, profile bar counts, and explicit LLM profile taking precedence
const pdom = {
  '[data-list]': { innerHTML: '', scrollTop: 0 },
  '[data-profiles]': { innerHTML: '' },
  '[data-group-toggle]': { attrs: {}, disabled: false, setAttribute(k, v) { this.attrs[k] = v; } },
  '[data-range]': { textContent: '' },
  '[data-page="prev"]': { disabled: false },
  '[data-page="next"]': { disabled: false },
};
const profTest = eval(
  '((dom) => { const $ = (sel) => dom[sel] || null, $$ = (sel) => sel === "[data-page]" ? [dom[\'[data-page="prev"]\'], dom[\'[data-page="next"]\']] : []; let jobs = [], filter = "all", profileFilter = "all", groupByProfile = true, openId = null, start = 0, profiles = [];' +
  s.slice(s.indexOf('const esc ='), s.indexOf('const LS =')) +
  s.slice(s.indexOf('const PAGE ='), s.indexOf('let cvs =')) +
  s.slice(s.indexOf('const blocked ='), s.indexOf('const single =')) +
  s.slice(s.indexOf('function matches'), s.indexOf('async function setState')) +
  s.slice(s.indexOf('function renderList'), s.indexOf('function excerpt')) +
  'return { profileOf, matches, run: (xs, pf = "all", grp = true) => { jobs = xs; profileFilter = pf; groupByProfile = grp; start = 0; const shown = renderList(); return { shown, listHtml: dom["[data-list]"].innerHTML, pbarHtml: dom["[data-profiles]"].innerHTML, toggleDisabled: dom["[data-group-toggle]"].disabled }; } }; })'
)(pdom);
const mixedJobs = [
  { id: 'ind1', title: 'Content Moderator', company: 'Co', location: 'Worldwide', source: 'himalayas', fit: 90 },
  { id: 'ai1', title: 'Religion Specialist – AI Trainer', company: 'Invisible', location: 'Worldwide', source: 'himalayas', fit: 85 },
  { id: 'ac1', title: 'PhD Candidate in Philosophy of Mind', company: 'Example University', location: 'Utrecht, Netherlands', source: 'ajo', fit: 80 },
  { id: 'te1', title: 'Profesor de Filosofía', company: 'Colegio', location: 'Santiago, Chile', source: 'chiletrabajos', fit: 75 },
  { id: 'ov1', title: 'Ambiguous Title', company: 'Co', location: 'Worldwide', source: 'himalayas', fit: 70, profile: 'edtech' },
];
ok(profTest.profileOf(mixedJobs[0]), 'industry');
ok(profTest.profileOf(mixedJobs[1]), 'ai');
ok(profTest.profileOf(mixedJobs[2]), 'academic');
ok(profTest.profileOf(mixedJobs[3]), 'teaching');
ok(profTest.profileOf(mixedJobs[4]), 'edtech');
ok(profTest.profileOf({ id: 'j1', title: 'Philosophy PhD', source: 'jobsacuk' }), 'academic');
ok(profTest.profileOf({ id: 'e1', title: 'Doctoral Fellow', source: 'euraxess' }), 'academic');
ok(profTest.profileOf({ id: 'p1', title: 'Concurso Académico', source: 'puc' }), 'academic');
ok(profTest.profileOf({ id: 'u1', title: 'Associate Officer', source: 'un' }), 'consulting');
const grpOut = profTest.run(mixedJobs, 'all', true);
ok(grpOut.shown.map((j) => j.id).join(','), 'ac1,ai1,te1,ov1,ind1');
ok(grpOut.listHtml.includes('data-group="academic"'), true);
ok(grpOut.listHtml.includes('data-group="ai"'), true);
ok(grpOut.pbarHtml.includes('data-profile="academic"'), true);
ok(grpOut.toggleDisabled, false);
const acOnly = profTest.run(mixedJobs, 'academic', true);
ok(acOnly.shown.map((j) => j.id).join(','), 'ac1');
ok(acOnly.listHtml.includes('data-group='), false);
ok(acOnly.toggleDisabled, true);
const flatOut = profTest.run(mixedJobs, 'all', false);
ok(flatOut.shown.map((j) => j.id).join(','), 'ind1,ai1,ac1,te1,ov1');
ok(flatOut.listHtml.includes('data-group='), false);
ok(flatOut.listHtml.includes('class="ib-prof"'), true);
// structured job posting template: extracts facts, standard sections, and "Further information" catch-all (XSS-safe)
const tplMod = eval(
  s.slice(s.indexOf('const esc ='), s.indexOf('const single =')) +
  s.slice(s.indexOf('function excerpt'), s.indexOf('function renderOpen')) +
  ';({ parseJobTemplate, renderJobTemplate })'
);
const mercorPost = {
  title: 'Educational Consultant',
  company: 'Mercor',
  text: [
    'About the job',
    'Mercor connects talent with AI labs , based in SF .',
    'Position: Education Expert',
    'Type: Contract',
    'Compensation: $45–$60/hour',
    'Location: Remote',
    'Role Responsibilities',
    'Design realistic scenarios.',
    'Review AI outputs.',
    'Qualifications',
    'Must-Have',
    'Bachelor degree.',
    'Strong writing.',
    'Preferred',
    'Advanced degree.',
    'Application Process (Takes 20–30 mins)',
    'Submit resume.',
    'Complete form.',
    'Resources & Support',
    'For details about the interview process, please check:',
    'For any help or support, reach out to:',
    'PS: Reviews happen daily.',
    'Originally posted on Himalayas',
  ].join('\n'),
};
const mp = tplMod.parseJobTemplate(mercorPost);
ok(mp.facts.map((f) => `${f.label}=${f.value}`).join('|'), 'Position=Education Expert|Type=Contract|Compensation=$45–$60/hour|Location=Remote');
ok(mp.sections.overview[0].text, 'Mercor connects talent with AI labs, based in SF.');
ok(mp.sections.responsibilities.length, 2);
ok(mp.sections.requirements.length, 2);
ok(mp.sections.preferred.length, 1);
ok(mp.sections.apply.length, 3);
ok(mp.sections.apply[0].prose, true);
ok(mp.sections.further.length, 1);
ok(mp.sections.further[0].text, 'PS: Reviews happen daily.');
const mh = tplMod.renderJobTemplate(mercorPost);
ok(mh.includes('data-sec="responsibilities"') && mh.includes('data-sec="requirements"') && mh.includes('data-sec="further"'), true);
ok(mh.includes('Originally posted on Himalayas'), false);
ok(mh.includes('please check:'), false);
// custom unknown sections go to Further information; Spanish tight bullets & links & XSS escaping
const esPost = {
  title: 'Profesor',
  company: 'Preu',
  text: 'Preu\nBuscamos docente.\nRequisitos:\n-Grado de Licenciatura.\n- <script>alert(1)</script>\nInformación Extra\nDetalle adicional no estándar.\nPara postular entra a https://example.com/apply',
};
const ep = tplMod.parseJobTemplate(esPost);
ok(ep.sections.requirements.map((x) => x.text).join('|'), 'Grado de Licenciatura.|<script>alert(1)</script>');
ok(ep.sections.further[0].sub, 'Información Extra');
ok(ep.sections.apply[0].text.includes('https://example.com/apply'), true);
const eh = tplMod.renderJobTemplate(esPost);
ok(eh.includes('<script>'), false);
ok(eh.includes('&lt;script&gt;alert(1)&lt;/script&gt;'), true);
ok(eh.includes('href="https://example.com/apply"'), true);
// live search (accent-folded, case-insensitive) and Bitácora entries: matching, order, escaping, safe links
{
  const sr = eval(s.slice(s.indexOf('const esc ='), s.indexOf('const NAMES')) + s.slice(s.indexOf('// ---------- live search'), s.indexOf('function matches')) + ';({ fold, jobHit, bitaHit, bitaOrder, bitaUrl, bitaRow, bitaOpen })');
  const jf = { id: 'f', title: 'Profesor de Filosofía', company: 'Colegio Ñuñoa', location: 'Santiago, Chile', source: 'chiletrabajos', why: 'Fits the teaching CV', text: 'Enseñanza media' };
  ok(sr.fold('Filosofía ÑUÑOA'), 'filosofia nunoa');
  ok(sr.jobHit(jf, ''), true);
  ok(sr.jobHit(jf, 'filosofia'), true);
  ok(sr.jobHit(jf, 'NUNOA'), true);
  ok(sr.jobHit(jf, 'ensenanza'), true);      // body text counts
  ok(sr.jobHit(jf, 'chiletrabajos'), true);  // so does the source
  ok(sr.jobHit(jf, 'teaching cv'), true);    // and Claude's why
  ok(sr.jobHit(jf, 'physics'), false);
  const b1 = { ID: 'a:1', 'Cargo y empresa': '<img src=x onerror=alert(1)>Docente, Colegio', Estado: 'Entrevista', Postulada: '2026-12-01', 'Último movimiento': '2026-12-10', Portal: 'Trabajando', Aviso: 'javascript:alert(1)', 'Qué destacar': 'Hablar de <b>Currículum</b>', Historial: ['- 2026-12-01, Enviada, Trabajando', '- 2026-12-10, Entrevista, Zoom: <script>x</script>'] };
  const b2 = { ID: 'b:2', 'Cargo y empresa': 'AI Trainer, Mercor', Estado: 'Rechazada', Postulada: '2026-12-05', 'Último movimiento': '2026-12-15', Portal: 'Mercor', Aviso: 'https://work.mercor.com/x', Historial: [] };
  ok(sr.bitaHit(b1, 'curriculum'), true);        // Qué destacar, accent-folded
  ok(sr.bitaHit(b1, 'zoom'), true);          // Historial
  ok(sr.bitaHit(b1, 'trabajando'), true);    // Portal
  ok(sr.bitaHit(b2, 'rechazada'), true);     // Estado
  ok(sr.bitaHit(b2, 'docente'), false);
  ok(sr.bitaOrder([b1, b2]).map((b) => b.ID).join(), 'b:2,a:1');   // most recent movement first
  ok(sr.bitaUrl(b1), ''); ok(sr.bitaUrl(b2), 'https://work.mercor.com/x');
  const row = sr.bitaRow(b1, true), open = sr.bitaOpen(b1);
  ok(/<img|<script|<b>/.test(row + open), false);
  ok(open.includes('&lt;script&gt;x&lt;/script&gt;') && open.includes('&lt;b&gt;Currículum&lt;/b&gt;'), true);
  ok(open.includes('javascript:'), false);   // a non-http Aviso gets no link at all
  ok(row.includes('data-bid="a:1"') && row.includes('data-state="interview"') && row.includes('aria-selected="true"'), true);
  ok(sr.bitaOpen(b2).includes('href="https://work.mercor.com/x"') && sr.bitaOpen(b2).includes('rel="noopener noreferrer"'), true);
  ok(sr.bitaOpen(b2).includes('Historial'), false);   // empty sections stay out
}
// x and s act on new and saved jobs only
{
  const calls = []; let onKey;
  const env = { state: 'new' };
  eval('((document, stateOf, setState) => { const $ = () => null, $$ = () => [], single = () => false, filter = "all"; let openId = "a";'
    + s.slice(s.indexOf("document.addEventListener('keydown'"), s.indexOf('let rz;')).replace(/openId = nxt [^;]*;/, '') + '})')(
    { activeElement: null, addEventListener: (_, f) => { onKey = f; } }, () => env.state, (id, st) => calls.push(st));
  const press = (state, key) => { env.state = state; calls.length = 0; onKey({ key, preventDefault() {} }); return calls.join(); };
  for (const st of ['applied', 'interview', 'offer', 'dismissed']) { ok(press(st, 'x'), ''); ok(press(st, 's'), ''); }
  ok(press('new', 'x'), 'dismissed'); ok(press('saved', 'x'), 'dismissed'); ok(press('new', 's'), 'saved'); ok(press('saved', 's'), 'new');
}
// shared panel: fetch polling never overwrites a running auto-apply, and never reopens a panel the user hid
const panelTest = (async () => {
  const els = { '[data-apply-panel]': { hidden: true }, '[data-apply-msg]': { textContent: '', classList: { toggle() {} } }, '[data-apply-log]': { textContent: '', hidden: true } };
  const panel = els['[data-apply-panel]'], msg = els['[data-apply-msg]'];
  const clicks = [];
  const p = eval('((document, $, fetch, setTimeout, clearTimeout) => { const renderApplyBar = () => {}, refreshStatusFromServer = async () => {};'
    + s.slice(s.indexOf('let applyInfo ='), s.indexOf('function savedApplyCountsNow')) + s.slice(s.indexOf('let panelDismissed'), s.indexOf('function renderApplyBar'))
    + s.slice(s.indexOf('async function pollApply'), s.indexOf('async function reloadJobs')) + s.slice(s.indexOf('async function pollFetch'), s.indexOf('(async () => {'))
    + 'return { pollFetch, applying: (v) => { applyInfo = { running: v }; } }; })')(
    { addEventListener: (_, f) => clicks.push(f) }, (q) => els[q] || null, async () => ({ ok: true, status: 200, json: async () => ({ running: true, tail: 'log' }) }), () => 0, () => {});
  const click = async (sel) => { for (const f of clicks) await f({ target: { closest: (q) => q === sel } }); };
  await p.pollFetch(); ok(panel.hidden, false); ok(msg.textContent.startsWith('Fetching jobs'), true);
  await click('[data-apply-panel-close]'); await p.pollFetch(); ok(panel.hidden, true);
  await click('[data-fetch-now]'); ok(panel.hidden, false);
  await click('[data-apply-log-toggle]'); await p.pollFetch(); ok(panel.hidden, true);   // Report also closes it
  await click('[data-apply-log-toggle]'); ok(panel.hidden, false); ok(msg.textContent.startsWith('Auto-apply running'), true);
  p.applying(true); await p.pollFetch(); ok(msg.textContent.startsWith('Auto-apply running'), true);
  p.applying(false); await p.pollFetch(); ok(msg.textContent.startsWith('Fetching jobs'), true);
})();
panelTest.then(() => console.log('ui selftest ok'));

// academic routing excludes UX / market researchers, gendered forms included
{
  const src = require('fs').readFileSync(require('path').join(__dirname, 'app.js'), 'utf8');
  const re = eval(src.match(/const PROF_ACADEMIC = (\/.*\/i);/)[1]);
  for (const t of ['Investigador UX', 'Investigador/a UX', 'Investigador(a) de mercado', 'Investigadora UX']) ok(re.test(t), false);
  ok(re.test('Investigador/a asociado'), true);
}
