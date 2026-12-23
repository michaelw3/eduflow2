/**
 * Layout check: plays lessons in every math topic on four screen sizes and fails when anything on a
 * kid screen sticks out of its card or the screen, gets cut off, or scrolls.
 *
 *   npm run build && npm run layout
 *
 * Runs on every pull request (see .github/workflows/ci.yml). Screenshots of failures go to
 * $LAYOUT_SHOTS (default /tmp/layout-check), never into the repo.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';

const PORT = 4179;
const BASE = `http://localhost:${PORT}/`;
const SHOTS = process.env.LAYOUT_SHOTS || '/tmp/layout-check';
const STEPS = Number(process.env.LAYOUT_STEPS || 14);
mkdirSync(SHOTS, { recursive: true });

/** Kid screens we promise never scroll or spill. */
const SCREENS = [
  ['small-phone', { width: 360, height: 640 }],
  ['phone', { width: 360, height: 780 }],
  ['browser-phone', { width: 411, height: 670 }],
  ['tablet', { width: 1194, height: 834 }]
];

/** Every topic of every subject pack, so new topics are checked without touching this file. */
function topics() {
  const out = [];
  const walk = (dir) => {
    for (const f of readdirSync(dir, { withFileTypes: true })) {
      if (f.isDirectory()) walk(join(dir, f.name));
      else if (f.name === 'pack.json') {
        const p = JSON.parse(readFileSync(join(dir, f.name), 'utf8'));
        for (const t of p.topics ?? []) out.push(t.id);
      }
    }
  };
  walk('packs');
  return process.env.LAYOUT_TOPICS ? process.env.LAYOUT_TOPICS.split(' ') : out;
}

/** Everything that's wrong with the screen right now (empty = fine). */
function problems() {
  const r = [];
  const vw = innerWidth, vh = innerHeight;
  const visible = (el) => {
    const s = getComputedStyle(el);
    const rc = el.getBoundingClientRect();
    return s.visibility !== 'hidden' && s.display !== 'none' && rc.width > 0 && rc.height > 0;
  };
  const name = (el) => `${el.tagName.toLowerCase()}.${String(el.className).split(' ').filter(Boolean).join('.')}`;
  for (const s of ['.lesson', '.lesson-card', '.board-sheet', '.home', '.screen']) {
    const el = document.querySelector(s);
    if (el && el.scrollHeight - el.clientHeight > 1 && getComputedStyle(el).overflowY !== 'auto') r.push(`${s} is ${el.scrollHeight - el.clientHeight}px too tall`);
  }
  const box = (sel, scope) => {
    const c = document.querySelector(sel);
    if (!c) return;
    const cr = c.getBoundingClientRect();
    for (const el of c.querySelectorAll(scope)) {
      if (!visible(el) || el.closest('[data-layout-free]')) continue;
      const rc = el.getBoundingClientRect();
      if (rc.top < cr.top - 1 || rc.bottom > cr.bottom + 1 || rc.left < cr.left - 1 || rc.right > cr.right + 1) {
        r.push(`${name(el)} sticks out of ${sel} (${Math.round(rc.top - cr.top)} top, ${Math.round(cr.bottom - rc.bottom)} bottom)`);
        return;
      }
    }
  };
  box('.lesson-card', '*');
  box('.board-sheet', '*');
  for (const el of document.querySelectorAll('.lesson *, .board-sheet *')) {
    if (!visible(el)) continue;
    const rc = el.getBoundingClientRect();
    if (rc.right > vw + 1 || rc.left < -1 || rc.bottom > vh + 1 || rc.top < -1) {
      r.push(`${name(el)} is off the screen`);
      break;
    }
  }
  const banner = document.querySelector('.warmup-banner > span');
  if (banner) {
    const lh = parseFloat(getComputedStyle(banner).lineHeight) || parseFloat(getComputedStyle(banner).fontSize) * 1.3;
    if (banner.getBoundingClientRect().height > lh * 1.5) r.push('warm-up banner wraps to 2 lines');
  }
  return r;
}

/** Anything sticking out sideways (the sideways chip rows scroll on purpose), and kid pages that scroll. */
function pageProblems(kid) {
  const r = [];
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('.slide-row, svg, nav') ) continue;
    const rc = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    if (rc.width && s.display !== 'none' && s.visibility !== 'hidden' && (rc.right > innerWidth + 1 || rc.left < -1)) {
      r.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ').filter(Boolean).join('.')} sticks out sideways`);
      break;
    }
  }
  const main = document.querySelector('main.app-main.fit');
  if (kid && main && main.scrollHeight - main.clientHeight > 1) r.push(`kid page scrolls (${main.scrollHeight - main.clientHeight}px too tall)`);
  return r;
}

async function tagOf(p) {
  return p.evaluate(() =>
    document.querySelector('.warmup-intro') ? 'intro'
      : document.querySelector('.warmup-banner') ? 'warmup'
      : document.querySelector('.lesson-done') ? 'done'
      : document.querySelector('.lesson-widget') ? 'learn'
      : document.querySelector('.lesson-phases .on')?.textContent.trim() || 'other'
  );
}

async function onboard(p) {
  await p.goto(BASE);
  await p.getByRole('button', { name: 'מתחילים' }).click();
  await p.fill('#pw1', '1234');
  await p.fill('#pw2', '1234');
  await p.getByRole('button', { name: 'שמירה והמשך' }).click();
  await p.fill('#child-name', 'נועה');
  await p.getByRole('button', { name: /בת:/ }).click();
  await p.getByRole('group', { name: 'גיל' }).getByRole('button', { name: '11' }).click();
  await p.getByRole('button', { name: 'המשך' }).click();
  await p.getByRole('button', { name: /אני נועה/ }).click();
  await p.getByRole('option').nth(0).click();
  await p.getByRole('button', { name: /בוחרת ב/ }).click();
  await p.getByRole('button', { name: 'לבית שלנו' }).click();
  await p.waitForTimeout(300);
}

async function runScreen(browser, [screen, viewport], list, fails) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, locale: 'he-IL' });
  const p = await ctx.newPage();
  // A step that can't find its button fails fast instead of waiting for 30 seconds, many times over.
  p.setDefaultTimeout(6000);
  p.on('pageerror', (e) => fails.push(`${screen}: page error ${e.message}`));
  const report = async (where) => {
    const bad = await p.evaluate(problems);
    if (!bad.length) return;
    const key = `${screen} ${where}: ${bad[0]}`;
    if (fails.some((f) => f.startsWith(`${screen} ${where.split(' ')[0]}`) && f.endsWith(bad[0]))) return;
    fails.push(key);
    await p.screenshot({ path: join(SHOTS, `${screen}-${where.replace(/\W+/g, '-')}.png`) });
  };
  await onboard(p);
  await report('home');
  const page = async (route, kid) => {
    await p.goto(BASE + route);
    await p.waitForTimeout(250);
    const bad = await p.evaluate(pageProblems, kid);
    if (bad.length && !fails.some((f) => f.startsWith(`${screen} ${route}`))) {
      fails.push(`${screen} ${route}: ${bad[0]}`);
      await p.screenshot({ path: join(SHOTS, `${screen}-${route.replace(/\W+/g, '-')}.png`) });
    }
  };
  for (const route of ['#/home', '#/map', '#/tasks', '#/store']) await page(route, true);
  await p.goto(BASE + '#/parent');
  await p.fill('input', '1234');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(300);
  await page('#/parent', false);
  // One child's page: open the first child, then each section (learning, tasks, settings).
  await p.locator('.list-item').first().click();
  await p.waitForTimeout(250);
  const childRoute = await p.evaluate(() => location.hash);
  for (const sec of ['learn', 'tasks', 'settings']) await page(`${childRoute.replace(/\/(learn|tasks|settings)$/, '')}/${sec}`, false);
  for (const t of list) {
    await p.goto(`${BASE}#/lesson/${t}`);
    await p.waitForTimeout(300);
    let boardSeen = false;
    for (let i = 0; i < STEPS; i++) {
      await p.waitForTimeout(60);
      const tag = await tagOf(p);
      await report(`${t} ${tag}`);
      if (tag === 'done') break;
      if (await p.locator('.board-sheet').count()) {
        await p.locator('.board-sheet .link-btn').first().click();
        continue;
      }
      if (await p.locator('.lesson-picture').count()) {
        await p.locator('.lesson-picture .link-btn').click();
        continue;
      }
      if (!boardSeen && tag !== 'warmup' && (await p.locator('.board-btn').count())) {
        boardSeen = true;
        await p.locator('.board-btn').first().click();
        await p.waitForTimeout(150);
        await report(`${t} board`);
        await p.locator('.board-sheet .link-btn').first().click();
      }
      const next = p.locator('.lesson-bottom .btn, .lesson-passed .btn');
      if ((await next.count()) && /הלאה|ממשיכים|החימום|עכשיו אני/.test(await next.first().innerText())) {
        await next.first().click();
        continue;
      }
      const answerable = (await p.locator('.answer:not([disabled]), .pad .pad-key:not([disabled])').count()) > 0;
      if (!answerable) {
        const w = p.locator('.lesson-widget button:not([disabled])');
        if (await w.count()) await w.first().click();
        else if (await next.count()) await next.first().click();
        continue;
      }
      if (await p.locator('.help-bubble').count() && i % 4 === 0) {
        await p.locator('.help-bubble').click();
        continue;
      }
      if (await p.locator('.pad').count()) {
        await p.locator('.pad .pad-key', { hasText: /^1$/ }).first().click();
        await report(`${t} typed`);
        await p.getByRole('button', { name: 'בדיקה' }).click();
      } else {
        const opts = p.locator('.answer:not([disabled])');
        await opts.nth(i % (await opts.count())).click();
      }
      await p.waitForTimeout(80);
      await report(`${t} answered`);
    }
  }
  await ctx.close();
}

async function main() {
  const dist = process.env.LAYOUT_DIST || 'dist';
  if (!existsSync(join(dist, 'index.html'))) throw new Error('Build first: npm run build');
  const server = spawn('npx', ['vite', 'preview', '--outDir', dist, '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
  try {
    for (let i = 0; i < 50; i++) {
      try {
        if ((await fetch(BASE)).ok) break;
      } catch {
        /* not up yet */
      }
      await new Promise((r) => setTimeout(r, 200));
    }
    const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
    const fails = [];
    const list = topics();
    await Promise.all(SCREENS.map((s) => runScreen(browser, s, list, fails)));
    await browser.close();
    if (fails.length) {
      console.error(`Layout check failed (${fails.length}). Screenshots in ${SHOTS}:\n- ${fails.join('\n- ')}`);
      process.exitCode = 1;
    } else console.log(`Layout check passed: ${list.length} topics on ${SCREENS.length} screen sizes.`);
  } finally {
    server.kill();
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
