// drives the UI over CDP: list paging, opening a job, saving it, the Tracked tab, phone single-pane view.
// Runs on its own server over a throwaway copy of ui/data, so the real tracker (status.json) is never written.
import { spawn } from 'node:child_process';
import { mkdtempSync, readdirSync, symlinkSync, cpSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import assert from 'node:assert/strict';
const UI = dirname(dirname(new URL(import.meta.url).pathname)), ROOT = dirname(UI);
const site = mkdtempSync(join(tmpdir(), 'jobradar-site-')), profile = mkdtempSync(join(tmpdir(), 'jobradar-chrome-'));
for (const f of readdirSync(UI)) if (f !== 'data' && !f.startsWith('.')) symlinkSync(realpathSync(join(UI, f)), join(site, f));
cpSync(join(UI, 'data'), join(site, 'data'), { recursive: true });
const PORT = 8799;
const server = spawn('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(ROOT)}); import jobs; from pathlib import Path; T = Path(${JSON.stringify(site)}); jobs.UI, jobs.DATA, jobs.STATUS, jobs.JOBS, jobs.RUNS = T, T / "data", T / "data/status.json", T / "data/jobs.json", T / "data/runs.json"; jobs.serve(${PORT})`], { stdio: 'ignore', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=9333', '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
const SHOTS = process.env.SHOTS;   // screenshots only when asked for
const shoot = async (name) => { if (!process.env.SHOTS) return; const r = await send('Page.captureScreenshot', {}); (await import('node:fs')).writeFileSync(join(SHOTS, name), Buffer.from(r.result.data, 'base64')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0; const pend = new Map(), errors = [];
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value;
try {
  await sleep(1500);
  const tabs = await (await fetch('http://127.0.0.1:9333/json')).json();
  ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push(d.params.args.map((a) => a.value || a.description).join(' ')); };
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/` }); await sleep(3000);
  const out = {};
  out.rows = await ev(`document.querySelectorAll('.ib-row').length`);
  out.range = await ev(`document.querySelector('[data-range]').textContent`);
  out.openTitle = await ev(`document.querySelector('.ib-head')?.textContent`);
  // fit bands: headers on All, no profile groups by default, long shots folded behind a button at the end of the list
  out.bands = await ev(`[...document.querySelectorAll('.ib-group[data-band]')].map(h => h.dataset.band)`);
  out.profileHeads = await ev(`document.querySelectorAll('.ib-group[data-group]').length`);
  out.groupPressed = await ev(`document.querySelector('[data-group-toggle]').getAttribute('aria-pressed')`);
  out.lowRows = await ev(`document.querySelectorAll('.ib-score[data-band="low"]').length`);
  out.closeChips = await ev(`document.querySelectorAll('.ib-row .ib-close').length`);
  out.whyLines = await ev(`document.querySelectorAll('.ib-row .ib-whyline').length`);
  out.newRows = await ev(`document.querySelectorAll('.ib-row .ib-new').length`);   // data-dependent: logged, not asserted
  await shoot('bands-desktop.png');
  out.longBtn = await ev(`document.querySelector('[data-long]')?.textContent`);
  const total = (r) => Number(String(r).split(' of ')[1]);
  await ev(`document.querySelector('[data-long]').click()`); await sleep(200);
  out.rangeExpanded = await ev(`document.querySelector('[data-range]').textContent`);
  out.lowRowsExpanded = await ev(`document.querySelectorAll('.ib-score[data-band="low"]').length`);
  out.longFocus = await ev(`document.activeElement?.querySelector?.('.ib-score')?.dataset.band`);
  await ev(`document.querySelectorAll('.ib-row')[2].click()`); await sleep(200);
  out.openAfterClick = await ev(`document.querySelector('.ib-head')?.textContent`);
  out.paneOverflows = await ev(`(p => p.scrollHeight > p.clientHeight + 1)(document.querySelector('[data-open]'))`);
  await ev(`document.querySelector('[data-page="next"]').click()`); await sleep(200);
  out.rangeAfterNext = await ev(`document.querySelector('[data-range]').textContent`);
  await ev(`document.querySelector('[data-page="prev"]').click()`); await sleep(200);
  out.rangeAfterPrev = await ev(`document.querySelector('[data-range]').textContent`);
  // Closing soon: earliest cutoff first
  await ev(`document.querySelector('[data-filter="soon"]').click()`); await sleep(200);
  out.soon = await ev(`fetch('data/jobs.json',{cache:'no-store'}).then(r=>r.json()).then(d => { const c = new Map(d.jobs.map(j => [j.id, Date.parse(j.cutoff)])); const t = [...document.querySelectorAll('.ib-row')].map(r => c.get(r.dataset.id)); const rows = [...document.querySelectorAll('.ib-row')]; return { rows: t.length, sorted: t.every((x, i) => Number.isFinite(x) && (!i || t[i - 1] <= x)), within30: rows.every(r => /^closes (today|tomorrow|in \\d+ days)$/.test(r.querySelector('.ib-close')?.textContent || '')), low: document.querySelectorAll('.ib-list .ib-score[data-band="low"]').length, more: document.querySelectorAll('.ib-list .ib-co-more').length, count: Number(document.querySelector('[data-count="soon"]').textContent), total: Number(document.querySelector('[data-range]').textContent.split(' of ')[1] || 0) }; })`);
  await shoot('bands-soon.png');
  await ev(`document.querySelector('[data-set="saved"]').click()`); await sleep(600);
  out.savedOnBoard = await ev(`Number(document.querySelector('[data-count="tracked"]').textContent)`);
  out.statusFile = await ev(`fetch('data/status.json',{cache:'no-store'}).then(r=>r.json()).then(o=>Object.values(o).map(v=>v.state).join(','))`);
  await ev(`document.querySelector('[data-filter="chile"]').click()`); await sleep(200);
  out.chileRange = await ev(`document.querySelector('[data-range]').textContent`);
  await ev(`document.querySelector('[data-more]')?.click()`); await sleep(100);
  out.fullPostScrolls = await ev(`document.querySelector('[data-open]').hasAttribute('data-full')`);
  out.cvLink = await ev(`document.querySelector('.ib-actions a[href^="cv/"]')?.textContent + ' -> ' + document.querySelector('.ib-actions a[href^="cv/"]')?.getAttribute('href')`);
  out.cvServed = await ev(`fetch(document.querySelector('.ib-actions a[href^="cv/"]').href).then(r=>r.status + ' ' + r.headers.get('content-type'))`);
  out.xss = await ev(`document.querySelectorAll('.ib-text script, .ib-head script').length`);
  // prepare-application panel on a job that has tailored answers (tracked in the copied status file)
  await ev(`document.querySelector('[data-filter="tracked"]').click()`); await sleep(200);
  out.prepJob = await ev(`fetch('cv/tailored/index.json').then(r=>r.json()).then(t => { const ids = t.filter(x=>x.answers).flatMap(x=>x.jobs); const row = [...document.querySelectorAll('.ib-row')].find(r => ids.includes(r.dataset.id)); row?.click(); return row?.dataset.id || null; })`); await sleep(300);
  await ev(`document.querySelector('[data-prep]').click()`); await sleep(800);
  out.prep = await ev(`(p => p && { boxes: p.querySelectorAll('.ib-copy').length, chrome: [...p.querySelectorAll('textarea')].some(t => /Never submit it/.test(t.value) && /Answers prepared for this job/.test(t.value)), fields: p.querySelectorAll('input').length, xss: p.querySelectorAll('script').length })(document.querySelector('.ib-prep'))`);
  await send('Browser.grantPermissions', { permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'], origin: `http://127.0.0.1:${PORT}` }).catch(() => {});
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });   // clipboard writes need a focused page
  await ev(`document.querySelector('.ib-prep [data-copy]').click()`); await sleep(300);
  out.copied = await ev(`document.querySelector('.ib-prep [data-copy]').textContent`);
  out.clip = await ev(`navigator.clipboard.readText().then(t => t.slice(0, 40), e => String(e))`);
  const shot = await send('Page.captureScreenshot', {}); (await import('node:fs')).writeFileSync(process.env.SHOT || join(tmpdir(), 'jobradar-prep.png'), Buffer.from(shot.result.data, 'base64'));
  await ev(`document.querySelector('[data-prep]').click()`); await sleep(200);
  out.prepClosed = await ev(`!document.querySelector('.ib-prep')`);
  // live search, Bitácora tab, triage keys, fetch status (GET only: the test never starts a real fetch)
  await ev(`document.querySelector('[data-filter="all"]').click()`); await sleep(200);
  const typeQ = (q) => ev(`(i => { i.value = ${JSON.stringify(q)}; i.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('[data-search]'))`);
  await typeQ('zzqxw-no-such-job'); await sleep(200);
  out.searchNone = await ev(`[document.querySelectorAll('.ib-row').length, document.querySelector('.ib-list .ib-empty')?.textContent || '', !document.querySelector('[data-search-clear]').hidden, document.activeElement === document.querySelector('[data-search]') || document.activeElement === document.body]`);
  await typeQ(''); await sleep(200);
  out.searchCleared = await ev(`document.querySelectorAll('.ib-row').length`);
  const word = await ev(`fetch('data/jobs.json',{cache:'no-store'}).then(r=>r.json()).then(d => (d.jobs.find(j => j.fit != null && j.fit < 55 && !j.closed && j.eligibility !== 'REJECT')?.title || '').split(/\s+/).find(w => w.length > 5) || '')`);
  if (word) { await typeQ(word); await sleep(200); out.searchLong = await ev(`[document.querySelectorAll('.ib-row').length, document.querySelectorAll('.ib-score[data-band="low"]').length, !!document.querySelector('[data-long]')]`); await typeQ(''); await sleep(200); }
  await ev(`document.querySelectorAll('.ib-row')[0].click()`); await sleep(150);
  const sel = `document.querySelector('.ib-row[aria-selected="true"]')?.dataset.id`;
  const before = await ev(sel);
  await ev(`document.body.focus(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'j', bubbles: true }))`); await sleep(200);
  out.jKey = [before, await ev(sel)];
  await ev(`document.activeElement.blur(); document.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true }))`); await sleep(100);
  out.slashFocus = await ev(`document.activeElement?.hasAttribute('data-search')`);
  await ev(`document.querySelector('[data-search]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`); await sleep(100);
  out.escBlur = await ev(`document.activeElement?.hasAttribute('data-search') === false`);
  await ev(`document.querySelector('[data-filter="bitacora"]').click()`); await sleep(300);
  out.bita = await ev(`({ rows: document.querySelectorAll('.ib-row--bita').length, count: Number(document.querySelector('[data-count="bitacora"]').textContent), api: null })`);
  out.bita.api = await ev(`fetch('api/bitacora',{cache:'no-store'}).then(r=>r.json()).then(d => d.entries.length)`);
  if (out.bita.rows) { await ev(`document.querySelector('.ib-row--bita').click()`); await sleep(200); out.bitaOpen = await ev(`[document.querySelector('.ib-head')?.textContent || '', document.querySelectorAll('[data-open] script').length, [...document.querySelectorAll('[data-open] a[href]')].every(a => /^https?:/.test(a.getAttribute('href')))]`); }
  out.fetchStatus = await ev(`fetch('api/fetch',{cache:'no-store'}).then(r=>r.json()).then(d => typeof d.running + ' ' + typeof d.tail)`);
  out.fetchBtn = await ev(`!!document.querySelector('[data-fetch-now]')`);
  await ev(`document.querySelector('[data-filter="all"]').click()`); await sleep(200);
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await send('Page.reload'); await sleep(3000);
  await shoot('bands-phone.png');
  out.phoneOverflow = await ev(`[...document.querySelectorAll('.ib-row, .ib-bar, .ib-search, .jb-bar')].filter(e => e.scrollWidth > e.clientWidth + 1).length + (document.documentElement.scrollWidth > innerWidth + 1 ? 1 : 0)`);
  out.phoneView = await ev(`document.querySelector('[data-app]').dataset.view`);
  out.phoneOpenHidden = await ev(`getComputedStyle(document.querySelector('[data-open]')).display`);
  await ev(`document.querySelector('.ib-row').click()`); await sleep(200);
  out.phoneAfterTap = await ev(`[document.querySelector('[data-app]').dataset.view, getComputedStyle(document.querySelector('.app__pane--list')).display, document.querySelector('.ib-head')?.textContent]`);
  await ev(`document.querySelector('[data-back]').click()`); await sleep(200);
  out.phoneBack = await ev(`document.querySelector('[data-app]').dataset.view`);
  await ev(`document.querySelector('[data-filter="bitacora"]').click()`); await sleep(200);
  if (await ev(`document.querySelectorAll('.ib-row--bita').length`)) {
    out.phoneBitaList = await ev(`[document.querySelector('[data-app]').dataset.view, getComputedStyle(document.querySelector('[data-open]')).display]`);
    await ev(`document.querySelector('.ib-row--bita').click()`); await sleep(200);
    out.phoneBitaOpen = await ev(`[document.querySelector('[data-app]').dataset.view, getComputedStyle(document.querySelector('.app__pane--list')).display, !!document.querySelector('.ib-head')]`);
    await ev(`document.querySelector('[data-back]').click()`); await sleep(200);
    out.phoneBitaBack = await ev(`[document.querySelector('[data-app]').dataset.view, document.activeElement?.hasAttribute('data-bid')]`);
    out.phoneBitaOverflow = await ev(`[...document.querySelectorAll('.ib-row, .ib-bar, .ib-search')].filter(e => e.scrollWidth > e.clientWidth + 1).length`);
  }
  console.log(JSON.stringify(out, null, 1)); console.log('errors:', errors);
  assert.ok(out.rows > 0, 'inbox lists jobs');
  assert.ok(out.openAfterClick, 'clicking a row opens it');
  assert.ok(out.bands.includes('high') && out.bands.includes('mid'), 'All tab shows band headers');
  assert.equal(out.profileHeads, 0, 'profile grouping is off at load'); assert.equal(out.groupPressed, 'false', 'By profile toggle reads off');
  assert.equal(out.lowRows, 0, 'long shots are collapsed by default');
  assert.match(out.longBtn || '', /^Show \d+ long shots?$/, 'a button offers the long shots');
  assert.ok(total(out.rangeExpanded) > total(out.range) && out.lowRowsExpanded > 0, 'showing long shots adds rows');
  assert.ok(out.closeChips > 0, 'rows show a closing chip');
  assert.equal(out.longFocus, 'low', 'showing long shots moves focus to the first one');
  assert.ok(out.whyLines > 0, 'strong fits show the why line');
  if (total(out.rangeExpanded) > 100) assert.notEqual(out.rangeAfterNext, out.rangeExpanded, 'next page moves the range');   // one page only when the data holds 100 rows or fewer
  assert.equal(out.rangeAfterPrev, out.rangeExpanded, 'prev page comes back');
  assert.ok(out.soon.rows > 0 && out.soon.sorted, 'Closing soon lists rows by ascending cutoff');
  assert.ok(out.soon.within30, 'every Closing soon row closes within 30 days'); assert.equal(out.soon.low, 0, 'no long shots in Closing soon'); assert.equal(out.soon.more, 0, 'no company cap in Closing soon'); assert.equal(out.soon.count, out.soon.total, 'Closing soon count matches its list');
  assert.equal(out.phoneOverflow, 0, 'phone rows and tabs do not overflow');
  assert.ok(out.savedOnBoard >= 1, 'saved job counts under Tracked');
  assert.match(out.statusFile, /saved/, 'save reaches the (copied) tracker');
  assert.equal(out.xss, 0, 'no script tags from job text');
  assert.ok(out.prepJob, 'a tailored job is in the Tracked list'); { assert.ok(out.prep?.boxes >= 5 && out.prep.chrome && out.prep.fields >= 3 && !out.prep.xss, 'prep panel shows copy boxes, ficha fields and the Chrome prompt'); assert.equal(out.copied, 'Copied', 'copy button copies'); assert.ok(out.prepClosed, 'prep button closes the panel'); }
  if (out.cvServed) assert.match(out.cvServed, /^200 application\/pdf/, 'CV link serves a PDF');
  assert.equal(out.phoneView, 'list', 'phone starts on the list');
  assert.equal(out.phoneAfterTap[0], 'open', 'phone tap opens the job');
  assert.equal(out.phoneBack, 'list', 'phone back returns to the list');
  if (out.phoneBitaOpen) { assert.deepEqual(out.phoneBitaList, ['list', 'none'], 'phone Bitácora starts on the list'); assert.deepEqual(out.phoneBitaOpen, ['open', 'none', true], 'phone tap opens a Bitácora entry'); assert.deepEqual(out.phoneBitaBack, ['list', true], 'back returns to the Bitácora row'); assert.equal(out.phoneBitaOverflow, 0, 'Bitácora rows fit the phone'); }
  assert.equal(out.searchNone[0], 0, 'a search with no match empties the list'); assert.match(out.searchNone[1], /No jobs match/, 'and says so'); assert.ok(out.searchNone[2], 'the clear button shows while searching');
  assert.ok(out.searchCleared > 0, 'clearing the search brings the rows back');
  if (out.searchLong) { assert.ok(out.searchLong[0] > 0 && out.searchLong[1] > 0 && !out.searchLong[2], 'a search shows matching long shots without the fold'); }
  assert.ok(out.jKey[0] && out.jKey[1] && out.jKey[0] !== out.jKey[1], 'j selects the next row');
  assert.ok(out.slashFocus, '/ focuses the search'); assert.ok(out.escBlur, 'Escape on an empty search leaves it');
  assert.equal(out.bita.rows, out.bita.count, 'Bitácora tab lists every entry'); assert.equal(out.bita.count, out.bita.api, 'Bitácora count matches api/bitacora');
  if (out.bitaOpen) { assert.ok(out.bitaOpen[0] && out.bitaOpen[1] === 0 && out.bitaOpen[2], 'a Bitácora entry opens safely'); }
  assert.equal(out.fetchStatus, 'boolean string', 'api/fetch reports status'); assert.ok(out.fetchBtn, 'Fetch button in the top bar');
  assert.deepEqual(errors, [], 'no console errors');
  console.log('click-through ok');
} catch (e) { console.error(e.message); process.exitCode = 1; } finally { chrome.kill(); server.kill(); await sleep(300); rmSync(profile, { recursive: true, force: true }); rmSync(site, { recursive: true, force: true }); }
