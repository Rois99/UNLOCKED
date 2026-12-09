/**
 * Capture iPhone-size (390x844) screenshots of every screen.
 *
 * Needs: the app running (npm run build && npm start), a local Supabase
 * seeded with `npm run seed`, and Playwright available to Node.
 *
 *   BASE_URL=http://localhost:3000 node scripts/screenshots.mjs
 *
 * Writes design/screenshots/<locale>/NN-name.png (viewport) and
 * design/screenshots/<locale>/full/NN-name.png (full scroll height).
 */
import { createRequire } from 'module';
import { mkdirSync } from 'fs';
import { join } from 'path';

// require() so a globally installed Playwright is found too.
const { chromium } = createRequire(import.meta.url)('playwright');

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const OUT  = join(process.cwd(), 'design', 'screenshots');
const LOCALES = (process.env.LOCALES ?? 'en,he').split(',');

const USERS = {
  onboarded: { email: 'rois@unlocked.app', password: 'Admin3005' },
  fresh:     { email: 'alex@unlocked.app', password: 'TestUser1!' },
};

const missed = [];
const browser = await chromium.launch();

async function newContext(locale) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: locale === 'he' ? 'he-IL' : 'en-US',
  });
  await setLang(ctx, locale);
  return ctx;
}

async function setLang(ctx, locale) {
  await ctx.addCookies([{ name: 'lang', value: locale, url: BASE }]);
}

function shooter(page, locale) {
  mkdirSync(join(OUT, locale, 'full'), { recursive: true });
  return async (name) => {
    await page.waitForLoadState('networkidle').catch(() => {});
    await page.waitForTimeout(700); // let entrance animations settle
    await page.screenshot({ path: join(OUT, locale, `${name}.png`) });
    await page.screenshot({ path: join(OUT, locale, 'full', `${name}.png`), fullPage: true });
    console.log(`  ✓ ${locale}/${name}`);
  };
}

async function login(ctx, page, user, locale) {
  await page.goto(`${BASE}/login`);
  await page.fill('input[type="email"]', user.email);
  await page.fill('input[type="password"]', user.password);
  await Promise.all([
    page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }),
    page.click('button[type="submit"]'),
  ]);
  await setLang(ctx, locale); // login mirrors the profile language into the cookie
}

async function attempt(label, fn) {
  try { await fn(); } catch (e) { missed.push(`${label}: ${e.message.split('\n')[0]}`); console.log(`  ✗ ${label}`); }
}

let workoutId = null;

for (const locale of LOCALES) {
  console.log(`\n[${locale}]`);

  // ── Public screens ─────────────────────────────────────────────────────────
  {
    const ctx = await newContext(locale);
    const page = await ctx.newPage();
    const shot = shooter(page, locale);
    await page.goto(BASE);              await shot('01-landing');
    await page.goto(`${BASE}/login`);    await shot('02-login');
    await page.goto(`${BASE}/register`); await shot('03-register');
    await ctx.close();
  }

  // ── Onboarding (new user; never submitted, so it can be re-run) ───────────
  {
    const ctx = await newContext(locale);
    const page = await ctx.newPage();
    const shot = shooter(page, locale);
    await login(ctx, page, USERS.fresh, locale);
    await page.goto(`${BASE}/onboarding`);
    await shot('04-onboarding-1-health');
    await attempt(`${locale} onboarding steps 2-4`, async () => {
      const main = page.locator('main');
      // Step 1: answer "no" to every question, accept the required consents.
      const rows = main.locator('div.flex.shrink-0.gap-1\\.5');
      for (let i = 0; i < await rows.count(); i++) await rows.nth(i).locator('button').nth(1).click();
      const boxes = main.locator('input[type="checkbox"]');
      const n = await boxes.count();
      for (let i = n - 3; i < n - 1; i++) await boxes.nth(i).check(); // terms + plan data
      await shot('04-onboarding-1-health-filled');
      const nextBtn = () => main.locator('button').last();
      await nextBtn().click();
      // Step 2: goals
      await page.waitForTimeout(300);
      await shot('05-onboarding-2-goals');
      await main.locator('button.border-dashed').first().click();
      await shot('05-onboarding-2-goals-picked');
      const pill = main.locator('div.rounded-xl.border-cyan-500\\/40 .flex-wrap button').first();
      if (await pill.count()) await pill.click();
      const target = main.locator('div.rounded-xl.border-cyan-500\\/40 input[type="number"]');
      if (await target.count()) await target.fill('20');
      await nextBtn().click();
      // Step 3: routine
      await page.waitForTimeout(300);
      await shot('06-onboarding-3-routine');
      await nextBtn().click();
      // Step 4: opening check
      await page.waitForTimeout(300);
      await shot('07-onboarding-4-check');
    });
    await ctx.close();
  }

  // ── Main app (onboarded user) ──────────────────────────────────────────────
  const ctx = await newContext(locale);
  const page = await ctx.newPage();
  const shot = shooter(page, locale);
  await login(ctx, page, USERS.onboarded, locale);
  // Save the language on the profile too, so Settings shows the matching choice.
  await page.goto(`${BASE}/settings`);
  await page.locator('main button', { hasText: locale === 'he' ? 'עברית' : 'English' }).click();
  await page.waitForTimeout(1000);

  await page.goto(`${BASE}/today`);        await shot('08-today');
  await page.goto(`${BASE}/skills`);       await shot('09-skills');

  await attempt(`${locale} upload proof popup`, async () => {
    const nodes = page.locator('button[aria-label]:not([disabled])');
    const count = await nodes.count();
    for (let i = 0; i < count; i++) {
      await nodes.nth(i).click({ force: true }).catch(() => {});
      await page.waitForTimeout(300);
      if (await page.locator('div.fixed.inset-0').count()) { await shot('10-skills-upload-proof'); return; }
    }
    throw new Error('no available skill opened the popup');
  });

  await page.goto(`${BASE}/progress`);     await shot('11-progress');
  await page.goto(`${BASE}/profile`);      await shot('12-profile');
  await page.goto(`${BASE}/profile/edit`); await shot('13-profile-edit');
  await page.goto(`${BASE}/settings`);     await shot('14-settings');

  await attempt(`${locale} workout runner`, async () => {
    if (!workoutId) {
      await page.goto(`${BASE}/today`);
      await Promise.all([
        page.waitForURL(/\/workout\/[^/]+$/, { timeout: 20000 }),
        page.locator('main form button').first().click(),
      ]);
      workoutId = page.url().split('/workout/')[1];
    }
    await page.goto(`${BASE}/workout/${workoutId}`);
    await shot('15-workout');
    const sheetBtns = page.locator('main button:has(svg.lucide-repeat), main button:has(svg.lucide-triangle-alert)');
    await sheetBtns.nth(0).click(); await shot('16-workout-swap');
    await page.keyboard.press('Escape');
    await page.goto(`${BASE}/workout/${workoutId}`);
    await sheetBtns.nth(1).click(); await shot('17-workout-pain');
    await page.goto(`${BASE}/workout/${workoutId}`);
    await page.locator('main button').last().click(); await shot('18-workout-finish');
  });
  await ctx.close();
}

// ── Workout done + feedback: finish once, then capture in each locale ──────
if (workoutId) {
  for (const locale of LOCALES) {
    const ctx = await newContext(locale);
    const page = await ctx.newPage();
    const shot = shooter(page, locale);
    await login(ctx, page, USERS.onboarded, locale);
    await attempt(`${locale} workout done`, async () => {
      await page.goto(`${BASE}/workout/${workoutId}/done`);
      // With loading.tsx the redirect back to the runner happens client-side.
      await page.waitForLoadState('networkidle'); await page.waitForTimeout(1000);
      if (!page.url().endsWith('/done')) {
        // Log every planned set, then finish, so Done and Progress show real data.
        const saveSet = page.locator('main button.w-full.bg-cyan-500');
        for (let i = 0; i < 30 && !page.url().endsWith('/done'); i++) {
          if (await saveSet.count()) { await saveSet.click(); await page.waitForTimeout(800); continue; }
          await page.locator('main button').last().click();
          await page.waitForTimeout(800);
          const sheet = page.locator('div.fixed.inset-0 button.bg-cyan-500');
          if (await sheet.count()) await sheet.click();
          await page.waitForURL(/\/done$/, { timeout: 20000 });
        }
      }
      await shot('19-workout-done');
    });
    await ctx.close();
  }
}

await browser.close();
if (missed.length) { console.log('\nNot captured:'); missed.forEach((m) => console.log('  - ' + m)); }
