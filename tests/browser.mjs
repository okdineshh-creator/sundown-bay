import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const base = process.env.GAME_URL || 'http://127.0.0.1:5173/';
const prod = process.argv.includes('--production');
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 850 } });
const errors = [];
page.setDefaultTimeout(12000);
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
page.on('pageerror', (e) => errors.push(e.message));
page.on('response', (r) => {
  if (!r.ok() && r.status() !== 304) errors.push(r.url() + ' ' + r.status());
});
const key = page.keyboard;
const shot = async (id) => page.screenshot({ path: '.tmp/' + id + '.jpg', quality: 94 });
const state = () =>
  page.evaluate(() => ({
    ...game.read(),
    pos: game.hero.p.toArray(),
    car: game.car.p.toArray(),
    speed: game.car.speed,
    anim: game.hero.current.getClip().name,
  }));
const wait = async (fn) => page.waitForFunction(fn);
try {
  await mkdir('.tmp', { recursive: true });
  await page.goto(base + '?test');
  await page.waitForSelector('#hud', { timeout: 45000 });
  await page.waitForTimeout(2100);
  await shot(prod ? 'production' : 'start');
  await key.press('m');
  await page.waitForSelector('#menu');
  await shot('map');
  await page.click('#light');
  await page.click('#quality');
  await key.press('m');
  await page.waitForTimeout(1800);
  await shot('evening');
  await key.press('p');
  await page.click('#light');
  await page.click('#quality');
  await key.press('p');
  if (!prod) {
    console.log('Ready', await state());
    await key.down('w');
    await wait(() => !document.querySelector('#prompt').hidden);
    await key.up('w');
    await key.press('e');
    await wait(() => game.read().driving);
    console.log('Enter', await state());
    await key.down('w');
    await wait(() => game.car.p.z < -22);
    await shot('driving');
    await wait(() => game.car.p.z < -64.5);
    await key.up('w');
    await key.down('Space');
    await wait(() => game.car.speed === 0);
    await key.up('Space');
    await key.press('e');
    await wait(() => !game.read().driving);
    console.log('Exit', await state());
    assert.ok(Math.abs((await state()).car[2] + 77.5) < 3);
    await key.down('Shift');
    await key.down('a');
    await wait(() => game.hero.p.x < -9.1);
    await key.up('a');
    await key.up('Shift');
    await wait(
      () =>
        document.querySelector('#prompt').textContent.includes('Collect') &&
        !document.querySelector('#prompt').hidden,
    );
    await key.press('e');
    await wait(() => game.read().stage === 2);
    console.log('Collected', await state());
    await page.waitForTimeout(1100);
    await key.down('Shift');
    await key.down('w');
    await wait(() => game.hero.p.z < -82);
    await key.up('w');
    await key.down('d');
    await wait(() => game.hero.p.x > 24);
    await key.up('d');
    await key.down('s');
    await wait(() => game.hero.p.z > -64.8);
    await key.up('s');
    await key.down('d');
    await wait(() => game.hero.p.x > 34);
    await key.up('d');
    await key.up('Shift');
    await wait(
      () =>
        document.querySelector('#prompt').textContent.includes('Deliver') &&
        !document.querySelector('#prompt').hidden,
    );
    await key.press('e');
    await wait(() => game.read().stage === 3);
    await wait(() => document.querySelector('#cash').textContent === '$750');
    await page.waitForTimeout(1100);
    await key.press('Space');
    await wait(() => game.hero.p.y > 0.6);
    await wait(() => game.hero.p.y === 0);
    await key.press('f');
    await wait(() => game.hero.current.getClip().name === 'Punch');
    await shot('punch');
    await key.down('Shift');
    await key.down('w');
    await wait(() => game.hero.current.getClip().name === 'Run');
    await key.up('w');
    await key.up('Shift');
    await page.mouse.click(721, 412);
    await page.mouse.move(1060, 465, { steps: 14 });
    await wait(() => Math.abs(game.read().orbit) > 0.5);
    await page.mouse.wheel(0, 260);
    await page.waitForTimeout(350);
    await shot('coast');
    console.log('Complete', await state());
    // Isolate an NPC in range to check interaction, hit registration and reaction.
    await page.evaluate(() => {
      const n = game.actors()[0].person;
      n.p.copy(game.hero.p);
      n.p.z -= 1;
      game.hero.angle = 0;
    });
    await key.press('e');
    await wait(() => game.actors()[0].person.hello > 0);
    await page.waitForTimeout(1500);
    await page.mouse.click(606, 422);
    await wait(() => game.actors()[0].person.hurt > 0);
    await wait(() => game.actors()[0].person.current.getClip().name === 'Run');
  } else {
    await key.down('w');
    await page.waitForSelector('#prompt');
    await key.up('w');
    await key.press('e');
    await wait(() => document.querySelector('#objective').textContent.includes('Drive'));
    await key.down('w');
    await page.waitForTimeout(1500);
    await key.up('w');
    assert.ok(parseInt(await page.textContent('#speed')) > 0);
  }
  assert.deepEqual(errors, []);
  console.log('Passed with no browser errors');
} catch (e) {
  console.error(errors);
  if (!prod) console.log(await state().catch(() => null));
  await shot('failure');
  throw e;
} finally {
  await browser.close();
}
