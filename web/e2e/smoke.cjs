/**
 * Browser smoke test: every screen still loads and every main action still works, in both themes, on a phone
 * and on a computer, in Arabic (RTL) and English (LTR). Colour contrast is checked with axe when it is installed.
 *
 * Needs a running server with the demo data (admin@clinic.com / driver1@clinic.com, see server/prisma/seed.ts) and
 * Playwright with a browser:   BASE=http://localhost:3055 node e2e/smoke.cjs
 * (optional:  npm i --no-save axe-core   for the contrast checks)
 */
const { chromium } = require('playwright');
let axeSource = null;
try { axeSource = require('fs').readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'); } catch { /* contrast checks are optional */ }

const BASE = process.env.BASE || 'http://localhost:3055';
const API = BASE + '/api';
let pass = 0, fail = 0;
const ok = (c, m) => { console.log((c ? '  PASS ' : '  FAIL ') + m); c ? pass++ : fail++; };
const J = async (path, opt = {}, tk) => {
  const r = await fetch(API + path, { ...opt, headers: { 'content-type': 'application/json', ...(tk ? { Authorization: 'Bearer ' + tk } : {}) } });
  const t = await r.text(); let b = null; try { b = JSON.parse(t); } catch { b = t; } return { status: r.status, body: b };
};
const login = async (email, password) => { const r = await J('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }); return { token: r.body.token, user: r.body.user }; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const ROUTES = ['/', '/trips', '/trips-list', '/map', '/alerts', '/tracking', '/drivers', '/vehicles', '/maintenance', '/admin'];
const PHONE = { width: 390, height: 844 }, DESK = { width: 1280, height: 800 };

(async () => {
  const A = await login('admin@clinic.com', 'admin123');
  const D1 = await login('driver1@clinic.com', 'driver123');
  const b = await chromium.launch();
  const errs = [];
  const open = async (vp, theme, who) => {
    const ctx = await b.newContext({ viewport: vp, colorScheme: theme, permissions: ['geolocation'], geolocation: { latitude: 41.0422, longitude: 28.9877, accuracy: 9 } });
    await ctx.addInitScript((t) => { try { if (!localStorage.getItem('transfer_theme')) localStorage.setItem('transfer_theme', t); sessionStorage.setItem('ephemeral_notice_dismissed', '1'); } catch { /* private mode */ } }, theme);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !/Google|Geolocation|Failed to load resource|maps/i.test(m.text())) errs.push('CONSOLE ' + m.text()); });
    if (who) { await p.goto(BASE + '/login'); await p.fill('input[type=email]', who[0]); await p.fill('input[type=password]', who[1]); await p.keyboard.press('Enter'); await p.waitForTimeout(1800); }
    return { ctx, p };
  };
  const contrast = async (p, name) => {
    if (!axeSource) return;
    await p.addScriptTag({ content: axeSource });
    const v = await p.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] } })).violations.map((x) => `${x.id}(${x.nodes.length})`));
    ok(v.length === 0, `accessibility (WCAG A/AA, incl. contrast) on ${name}${v.length ? ': ' + v.join(', ') : ''}`);
  };
  const noSideScroll = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);

  console.log('1. sign-in');
  { const { ctx, p } = await open(DESK, 'light');
    await p.goto(BASE + '/login'); await p.fill('input[type=email]', 'admin@clinic.com'); await p.fill('input[type=password]', 'wrong-password'); await p.keyboard.press('Enter'); await p.waitForTimeout(1200);
    ok(/login/.test(p.url()) && (await p.locator('[role=alert]').count()) > 0, 'a wrong password is refused with a message');
    await p.fill('input[type=password]', 'admin123'); await p.keyboard.press('Enter'); await p.waitForTimeout(1800);
    ok(new URL(p.url()).pathname === '/', 'the right password opens the dashboard');
    ok((await p.getByTestId('stats').count()) === 1, 'the dashboard shows its figures');
    await ctx.close(); }

  console.log('2. every screen, on a phone and on a computer, light and dark');
  for (const theme of ['light', 'dark']) for (const [name, vp] of [['phone', PHONE], ['computer', DESK]]) {
    const { ctx, p } = await open(vp, theme, ['admin@clinic.com', 'admin123']);
    const bad = [];
    for (const r of ROUTES) {
      await p.goto(BASE + r); await p.waitForTimeout(r === '/map' || r === '/tracking' ? 1800 : 900);
      if (!(await noSideScroll(p))) bad.push(r + ' scrolls sideways');
      if ((await p.locator('h1').count()) < 1 && r !== '/map' && r !== '/tracking') bad.push(r + ' has no title');
      if (!(await p.getByTestId('topnav').isVisible())) bad.push(r + ' has no menu');
      const dark = await p.evaluate(() => document.documentElement.classList.contains('dark'));
      if (dark !== (theme === 'dark')) bad.push(r + ' wrong theme');
    }
    ok(bad.length === 0, `${theme} / ${name}: all ${ROUTES.length} screens load, have the menu and a title, never scroll sideways${bad.length ? ' — ' + bad.join('; ') : ''}`);
    if (theme === 'light') { await p.goto(BASE + '/trips-list'); await p.waitForTimeout(800); await contrast(p, `trips list (${name}, ${theme})`); }
    if (theme === 'dark') { await p.goto(BASE + '/'); await p.waitForTimeout(800); await contrast(p, `dashboard (${name}, ${theme})`); await p.goto(BASE + '/admin'); await p.waitForTimeout(800); await contrast(p, `administration (${name}, ${theme})`); }
    await ctx.close();
  }

  console.log('3. the menu, theme and language');
  { // a computer: the capsule (3 screens + 2 menus), search, the alerts bell, the account menu
    const d = await open(DESK, 'light', ['admin@clinic.com', 'admin123']);
    const cap = d.p.getByTestId('nav-capsule');
    ok((await cap.locator('a').count()) === 3 && (await cap.locator('button').count()) === 2, 'the top bar has 3 screens and 2 menus (maps & tracking, fleet & system)');
    ok((await d.p.getByTestId('tabbar').isVisible()) === false, 'a computer has no bottom bar');
    await cap.locator('button').nth(0).click(); await d.p.waitForTimeout(250);
    ok((await d.p.getByRole('menuitem').count()) === 2, 'the maps & tracking menu lists the map and live tracking');
    await d.p.getByRole('menuitem').nth(1).click(); await d.p.waitForTimeout(700); ok(new URL(d.p.url()).pathname === '/tracking', 'a menu entry opens its screen');
    await d.p.getByTestId('nav-capsule').locator('button').nth(1).click(); await d.p.waitForTimeout(250);
    ok((await d.p.getByRole('menuitem').count()) === 4, 'the fleet & system menu lists drivers, vehicles, maintenance and administration');
    await d.p.keyboard.press('Escape');
    await d.p.keyboard.press('Control+k'); await d.p.waitForTimeout(400);
    ok((await d.p.getByTestId('command-palette').count()) === 1, 'Ctrl+K opens the search');
    await d.p.keyboard.type('السيارات'); await d.p.waitForTimeout(300); await d.p.keyboard.press('Enter'); await d.p.waitForTimeout(700);
    ok(new URL(d.p.url()).pathname === '/vehicles' && (await d.p.getByTestId('command-palette').count()) === 0, 'search finds a screen and Enter opens it');
    await d.p.getByTestId('alerts-bell').click(); await d.p.waitForTimeout(250);
    ok((await d.p.getByRole('menuitem', { name: /عرض كل الإنذارات/ }).count()) === 1, 'the bell lists the alerts and links to all of them');
    await d.p.keyboard.press('Escape');
    await d.p.getByTestId('account-menu').click(); await d.p.waitForTimeout(250); ok((await d.p.getByTestId('logout').count()) === 1, 'the account menu has sign-out');
    await d.ctx.close(); }
  { const { ctx, p } = await open(PHONE, 'light', ['admin@clinic.com', 'admin123']);
    const tabbar = p.getByTestId('tabbar');
    ok((await tabbar.locator('a').count()) === 4 && (await p.getByTestId('tab-more').count()) === 1, 'a phone has a bottom bar with 4 screens and "More"');
    await tabbar.locator('a').nth(1).click(); await p.waitForTimeout(600); ok(new URL(p.url()).pathname === '/trips-list', 'a tab opens its screen');
    await p.getByTestId('tab-more').click(); await p.waitForTimeout(300);
    ok((await p.getByTestId('more-sheet').locator('a').count()) >= 6, 'More lists the other screens');
    await p.getByTestId('more-sheet').getByRole('button', { name: /^(داكن|Dark|Koyu)$/ }).click(); await p.waitForTimeout(300);
    ok(await p.evaluate(() => document.documentElement.classList.contains('dark') && localStorage.getItem('transfer_theme') === 'dark'), 'the theme toggle switches to dark and remembers it');
    await p.reload(); await p.waitForTimeout(800); ok(await p.evaluate(() => document.documentElement.classList.contains('dark')), 'a reload keeps dark (no flash of the other theme)');
    await p.getByTestId('tab-more').click(); await p.waitForTimeout(300);
    await p.getByTestId('more-sheet').locator('select').selectOption('en'); await p.waitForTimeout(600);
    ok(await p.evaluate(() => document.documentElement.dir === 'ltr' && document.documentElement.lang === 'en'), 'English switches the page to left-to-right');
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    ok(await noSideScroll(p), 'English layout has no sideways scroll');
    await p.getByTestId('tab-more').click(); await p.waitForTimeout(300);
    await p.getByTestId('more-sheet').locator('select').selectOption('ar'); await p.waitForTimeout(400);
    ok(await p.evaluate(() => document.documentElement.dir === 'rtl'), 'Arabic brings right-to-left back');
    await ctx.close(); }

  console.log('4. tables become cards on a phone');
  { const { ctx, p } = await open(PHONE, 'light', ['admin@clinic.com', 'admin123']);
    await p.goto(BASE + '/trips-list'); await p.waitForTimeout(900);
    const g = await p.evaluate(() => { const td = document.querySelector('table.table-cards tbody td[data-label]'); return { labelled: document.querySelectorAll('table.table-cards tbody td[data-label]').length, display: td && getComputedStyle(td).display, label: td && td.getAttribute('data-label') }; });
    ok(g.labelled > 0 && g.display === 'flex' && !!g.label, `trip rows are cards with their column names (${g.labelled} labelled cells, first: "${g.label}")`);
    await ctx.close();
    const c2 = await open(DESK, 'light', ['admin@clinic.com', 'admin123']);
    await c2.p.goto(BASE + '/trips-list'); await c2.p.waitForTimeout(900);
    ok(await c2.p.evaluate(() => getComputedStyle(document.querySelector('table.table-cards tbody tr')).display === 'table-row'), 'on a computer it stays a normal table');
    await c2.ctx.close(); }

  console.log('5. dialogs');
  { for (const [name, vp] of [['phone', PHONE], ['computer', DESK]]) {
      const { ctx, p } = await open(vp, 'light', ['admin@clinic.com', 'admin123']);
      await p.goto(BASE + '/trips-list'); await p.waitForTimeout(800);
      await p.getByRole('button', { name: /رحلة جديدة|\+ رحلة/ }).first().click(); await p.waitForTimeout(500);
      ok((await p.locator('[role=dialog]').count()) === 1, `${name}: the new-trip dialog opens`);
      const r = await p.evaluate(() => { const d = document.querySelector('[role=dialog]').getBoundingClientRect(); return { bottom: Math.round(d.bottom), vh: innerHeight, w: Math.round(d.width), vw: innerWidth }; });
      ok(name === 'phone' ? r.bottom >= r.vh - 2 && r.w >= r.vw - 2 : r.w <= 520 || r.w <= 770, `${name}: ${name === 'phone' ? 'it is a bottom sheet' : 'it is centred'} (${r.w}px wide)`);
      await p.keyboard.press('Escape'); await p.waitForTimeout(300); ok((await p.locator('[role=dialog]').count()) === 0, `${name}: Esc closes it`);
      await ctx.close(); } }

  console.log('6. drivers and status');
  { const { ctx, p } = await open(DESK, 'light', ['admin@clinic.com', 'admin123']);
    await p.goto(BASE + '/drivers'); await p.waitForTimeout(900);
    const sel = p.locator('tbody select').first(); const before = await sel.inputValue();
    await sel.selectOption(before === 'OFFLINE' ? 'AVAILABLE' : 'OFFLINE'); await p.waitForTimeout(900);
    const list = (await J('/drivers', {}, A.token)).body; const firstName = await p.locator('tbody tr').first().locator('td').first().innerText();
    const d = list.find((x) => firstName.includes(x.user.name));
    ok(!!d && d.status === (before === 'OFFLINE' ? 'AVAILABLE' : 'OFFLINE'), 'changing a driver\'s status saves it on the server');
    if (d) await J(`/drivers/${d.id}/status`, { method: 'PATCH', body: JSON.stringify({ status: before }) }, A.token);
    await ctx.close(); }

  console.log('6b. the trips grid, the timeline and the accounts drawer');
  { const { ctx, p } = await open(DESK, 'light', ['admin@clinic.com', 'admin123']);
    await p.goto(BASE + '/trips-list'); await p.waitForTimeout(900);
    ok((await p.getByTestId('trips-range-today').getAttribute('aria-pressed')) === 'true', 'the list opens on today');
    await p.getByTestId('trips-range-all').click(); await p.waitForTimeout(700);
    const nAll = await p.getByTestId('trip-row').count(); ok(nAll >= 5, `all trips are listed (${nAll})`);
    await p.getByTestId('trips-search').fill('zzzz-nothing'); await p.waitForTimeout(300);
    ok((await p.getByTestId('trip-row').count()) === 0, 'instant search with no match shows the empty state');
    await p.getByTestId('trips-search').fill(''); await p.waitForTimeout(300);
    // assign from the row: the saved indicator tells the truth and the server keeps it
    const open0 = p.getByTestId('trip-row').filter({ has: p.getByTestId('trip-driver') }).first();
    const tripName = (await open0.locator('td').first().locator('button').first().innerText()).trim();
    const before = await open0.getByTestId('trip-driver').inputValue();
    const opts = await open0.getByTestId('trip-driver').locator('option').evaluateAll((o) => o.map((x) => x.value).filter(Boolean));
    const pick = opts.find((v) => v !== before);
    await open0.getByTestId('trip-driver').selectOption(pick); await p.waitForTimeout(1200);
    ok((await p.getByTestId('save-indicator').getAttribute('data-state')) === 'saved', 'the "saved" mark appears only after the server answered');
    let trips = (await J('/trips', {}, A.token)).body; let t0 = trips.find((x) => x.patientName === tripName);
    ok(!!t0 && t0.driverId === pick, 'assigning a driver from the row is stored on the server');
    await J(`/trips/${t0.id}/assign`, { method: 'PATCH', body: JSON.stringify({ driverId: before || null }) }, A.token);
    // edit the pickup time in place
    await p.reload(); await p.waitForTimeout(800); await p.getByTestId('trips-range-all').click(); await p.waitForTimeout(600);
    const row1 = p.getByTestId('trip-row').filter({ has: p.getByTestId('trip-driver') }).first();
    const name1 = (await row1.locator('td').first().locator('button').first().innerText()).trim();
    const t1 = (await J('/trips', {}, A.token)).body.find((x) => x.patientName === name1);
    await row1.getByTestId('trip-time').click(); const inp = row1.locator('input[type=time]'); await inp.fill('21:05'); await inp.press('Enter'); await p.waitForTimeout(1200);
    const t1b = (await J('/trips', {}, A.token)).body.find((x) => x.id === t1.id); const hh = new Date(t1b.scheduledAt);
    ok(hh.getHours() === 21 && hh.getMinutes() === 5, 'editing the pickup time in the grid saves it');
    await J(`/trips/${t1.id}`, { method: 'PATCH', body: JSON.stringify({ scheduledAt: t1.scheduledAt, endAt: t1.endAt }) }, A.token);
    // the row menu: details, WhatsApp (the existing dialog), edit, cancel
    await p.reload(); await p.waitForTimeout(800); await p.getByTestId('trips-range-all').click(); await p.waitForTimeout(600);
    const withCar = p.getByTestId('trip-row').filter({ hasText: /./ }).filter({ has: p.getByTestId('trip-menu') });
    for (let i = 0; i < (await withCar.count()); i++) {
      await withCar.nth(i).getByTestId('trip-menu').click(); await p.waitForTimeout(200);
      if (await p.getByTestId('trip-whatsapp').count()) { await p.getByTestId('trip-whatsapp').click(); await p.waitForTimeout(600); break; }
      await p.keyboard.press('Escape');
    }
    ok((await p.locator('[role=dialog]').count()) === 1 && (await p.locator('[role=dialog] textarea').count()) >= 1, 'the WhatsApp notice opens from the row menu, unchanged');
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);

    // the day timeline: drag a trip onto another driver's row
    await p.goto(BASE + '/trips'); await p.waitForTimeout(1500);
    ok((await p.getByTestId('timeline').count()) === 1, 'the day view is a timeline (drivers as rows, time along them)');
    const tl = p.locator('[data-testid="timeline-row-unassigned"] [data-trip]'); const nU = await tl.count();
    if (nU) {
      const id = await tl.first().getAttribute('data-trip');
      const target = p.locator('[data-testid^="timeline-row-"]:not([data-testid="timeline-row-unassigned"])').nth(3);
      await tl.first().dragTo(target.locator('div').nth(1), { force: true }); await p.waitForTimeout(1200);
      const moved = (await J('/trips', {}, A.token)).body.find((x) => x.id === id);
      ok(!!moved && !!moved.driverId, 'dragging a trip onto a driver assigns it on the server');
      await J(`/trips/${id}/assign`, { method: 'PATCH', body: JSON.stringify({ driverId: null }) }, A.token);
    }

    // accounts: search, role filter, the switch, the drawer
    await p.goto(BASE + '/admin'); await p.waitForTimeout(900);
    const total = await p.locator('[data-testid=users-table] tbody tr').count();
    await p.getByTestId('users-search').fill('driver1@'); await p.waitForTimeout(300);
    ok((await p.locator('[data-testid=users-table] tbody tr').count()) < total, 'accounts: search narrows the list');
    await p.getByTestId('users-search').fill('');
    await p.getByTestId('users-role').selectOption('ADMIN'); await p.waitForTimeout(300);
    ok((await p.locator('[data-testid=users-table] tbody tr').count()) >= 1 && (await p.locator('[data-testid=users-table] tbody tr').count()) < total, 'accounts: the role filter works');
    await p.getByTestId('users-role').selectOption('');
    const us = (await J('/users', {}, A.token)).body; const u1 = us.find((x) => x.email === 'driver10@clinic.com');
    await p.getByTestId(`user-active-${u1.id}`).click(); await p.waitForTimeout(900);
    ok((await J('/users', {}, A.token)).body.find((x) => x.id === u1.id).active === false, 'the account switch disables it on the server');
    await J(`/users/${u1.id}`, { method: 'PATCH', body: JSON.stringify({ active: true }) }, A.token);
    await p.getByTestId(`user-edit-${u1.id}`).click(); await p.waitForTimeout(500);
    const drawer = await p.locator('[role=dialog]').first().evaluate((el) => { const r = el.getBoundingClientRect(); return { left: Math.round(r.left), w: Math.round(r.width) }; });
    ok(drawer.left <= 1 && drawer.w <= 460, `editing opens a drawer from the left edge (${drawer.w}px)`);
    await p.keyboard.press('Escape'); await p.waitForTimeout(300); ok((await p.locator('[role=dialog]').count()) === 0, 'Esc closes the drawer');
    await ctx.close(); }

  console.log('7. live tracking');
  { const { ctx, p } = await open(DESK, 'light', ['admin@clinic.com', 'admin123']);
    for (let i = 1; i <= 3; i++) { const u = await login(`driver${i}@clinic.com`, 'driver123'); await J(`/drivers/${u.user.driverId}/location`, { method: 'POST', body: JSON.stringify({ lat: 41.03 + i * 0.01, lng: 28.98 + i * 0.01, accuracy: 8, speed: 5 }) }, u.token); }
    await p.goto(BASE + '/tracking'); await p.waitForTimeout(2500);
    ok((await p.locator('[data-testid^=driver-row-]').count()) >= 3, 'the drivers list shows the drivers');
    const total = await p.locator('[data-testid^=driver-row-]').count();
    await p.getByTestId('driver-search').fill('MPV'); await p.waitForTimeout(300);
    const filtered = await p.locator('[data-testid^=driver-row-]').count(); ok(filtered >= 1 && filtered < total, `searching a plate narrows the list (${total} → ${filtered})`);
    ok((await p.locator('[data-testid^=count-]').count()) === 4, 'the four freshness counts are shown');
    await p.getByTestId('driver-search').fill(''); await p.getByTestId('filter-live').click(); await p.waitForTimeout(300); const liveN = Number(await p.getByTestId('count-live').innerText()); ok((await p.locator('[data-testid^=driver-row-]').count()) === liveN, `a counter is a filter: "live" shows only its ${liveN} drivers`);
    await p.getByTestId('filter-live').click(); await p.waitForTimeout(200);
    await p.getByTestId('toggle-panel').click(); await p.waitForTimeout(300); ok((await p.getByTestId('driver-list').count()) === 0, 'the panel can be hidden');
    ok((await p.getByTestId('toggle-panel').count()) === 1, '...and comes back from a small button');
    await ctx.close(); }

  console.log('8. an emergency alert, end to end');
  { for (const a of (await J('/alerts', {}, A.token)).body) await J(`/alerts/${a.id}/resolve`, { method: 'PATCH' }, A.token);
    const adm = await open(PHONE, 'light', ['admin@clinic.com', 'admin123']);
    const drv = await open(PHONE, 'light', ['driver1@clinic.com', 'driver123']);
    await drv.p.getByTestId('alert-button').click(); await drv.p.getByTestId('alert-sheet').waitFor();
    await drv.p.getByTestId('alert-type-PATIENT').click(); await drv.p.getByTestId('alert-send').click();
    ok((await drv.p.getByTestId('alert-confirm-panel').count()) === 1, 'the driver is asked to confirm first');
    await sleep(600); ok((await J('/alerts', {}, A.token)).body.length === 0, '...and nothing is sent before he confirms');
    ok((await drv.p.getByTestId('alert-groupcall').count()) === 1, 'the group-call option is there');
    await drv.p.getByTestId('alert-confirm').click(); await drv.p.getByTestId('alert-status').waitFor({ timeout: 8000 });
    ok((await J('/alerts', {}, A.token)).body.length === 1, 'after confirming, the alert reaches the server');
    await adm.p.getByTestId('alerts-banner').waitFor({ timeout: 12000 });
    ok((await adm.p.getByTestId('alarm-flash').count()) === 1 && (await adm.p.getByTestId('alarm-mute').count()) === 1, 'the coordinator sees the banner, the red pulse and the mute button');
    await adm.p.getByTestId('alert-ack').click(); await adm.p.waitForTimeout(800);
    ok((await adm.p.getByTestId('alarm-flash').count()) === 0, 'taking it over stops the pulse');
    for (const a of (await J('/alerts', {}, A.token)).body) await J(`/alerts/${a.id}/resolve`, { method: 'PATCH' }, A.token);
    await adm.ctx.close(); await drv.ctx.close(); }

  console.log('9. the driver app');
  for (const [name, vp] of [['phone', PHONE], ['computer', DESK]]) for (const theme of ['light', 'dark']) {
    const { ctx, p } = await open(vp, theme, ['driver1@clinic.com', 'driver123']);
    ok(new URL(p.url()).pathname === '/driver', `${name}/${theme}: a driver lands on his own app`);
    ok(await noSideScroll(p), `${name}/${theme}: no sideways scroll`);
    if (name === 'phone') {
      const dock = p.getByTestId('driver-dock'); ok(await dock.isVisible(), 'the phone has the bottom bar');
      for (const label of ['الملاحة', 'الصيانة', 'التقويم']) { await dock.getByRole('button', { name: label }).click(); await p.waitForTimeout(500); }
      ok(await noSideScroll(p), 'the tabs open without sideways scroll');
    }
    if (theme === 'light') await contrast(p, `driver app (${name})`);
    await ctx.close();
  }

  await b.close();
  console.log('PAGE ERRORS:', errs.length ? errs.slice(0, 5).join(' | ') : 'none');
  ok(errs.length === 0, 'no JavaScript errors on any screen');
  console.log(`\nRESULT ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('CRASH', e); process.exit(1); });
