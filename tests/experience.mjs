// Run against the Vite dev server, or set GAME_URL to a production preview.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:5173/');
url.searchParams.set('test', '');
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 850 } });
page.setDefaultTimeout(15000);
const errors = [];
function monitor(tab) {
  tab.on('pageerror', (error) => errors.push(error.message));
  tab.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  tab.on('response', (response) => {
    if (response.status() >= 400) errors.push(response.status() + ' ' + response.url());
  });
}
monitor(page);
page.on('popup', monitor);

try {
  // Observe a real decode and the native Web Audio graph, including scheduled gain changes.
  await page.addInitScript(() => {
    const decoded = new WeakSet();
    const destinations = new WeakMap();
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (target, ...ports) {
      destinations.set(this, target);
      return connect.call(this, target, ...ports);
    };
    const probe = (window.musicProbe = { starts: 0 });
    window.AudioContext = class extends AudioContext {
      async decodeAudioData(...args) {
        const buffer = await super.decodeAudioData(...args);
        decoded.add(buffer);
        return buffer;
      }
      createBufferSource() {
        const source = super.createBufferSource();
        const start = source.start.bind(source);
        source.start = (...args) => {
          start(...args);
          if (!source.loop || !decoded.has(source.buffer) || source.buffer.duration <= 60) return;
          probe.starts++;
          probe.track = source;
          probe.gains = [];
          for (let node = source; node; node = destinations.get(node)) {
            if (node instanceof GainNode) probe.gains.push(node.gain);
            if (node === this.destination) probe.connected = true;
          }
        };
        return source;
      }
    };
  });

  const key = page.keyboard;
  const pauseState = (state) =>
    page.waitForFunction((expected) => musicProbe.track.context.state === expected, state);
  const musicGain = (level) =>
    page.waitForFunction(
      (expected) =>
        Math.abs(musicProbe.gains[0].value - expected) < 0.005 &&
        Math.abs(musicProbe.gains.at(-1).value - 0.42) < 0.005,
      level,
    );

  await page.goto(url.href);
  await page.waitForSelector('#hud', { timeout: 45000 });
  await key.press('v');
  await page.waitForFunction(() => musicProbe.connected, null, { timeout: 30000 });
  await pauseState('running');
  assert.ok((await page.evaluate(() => musicProbe.gains.length)) >= 2);
  await musicGain(0.42);
  console.log(
    'Looping soundtrack, seconds:',
    await page.evaluate(() => musicProbe.track.buffer.duration),
  );

  // Only a development build exposes the live camera. Read its world-space back vector
  // because Euler yaw wraps at ±90 degrees when looking behind the player.
  if (await page.evaluate(() => !!window.game?.camera)) {
    const back = () => page.evaluate(() => game.camera.matrixWorld.elements.slice(8, 11));
    const before = await back();
    await key.down('c');
    const checkFacing = (sign) =>
      page.waitForFunction(
        ({ before, sign }) =>
          sign * before.reduce((dot, v, i) => dot + v * game.camera.matrixWorld.elements[8 + i], 0) >
          0.8,
        { before, sign },
      );
    await checkFacing(-1);
    await key.up('c');
    await checkFacing(1);
    console.log('Look back and release passed');
  }

  await key.press('b');
  await musicGain(0);
  await key.press('b');
  await musicGain(0.42);
  await key.press('p');
  await page.waitForSelector('#menu');
  await pauseState('suspended');
  const music = page.locator('#music');
  assert.equal(await music.inputValue(), '42');
  await music.fill('27');

  const support = page.locator('#support');
  assert.equal(await support.getAttribute('target'), '_blank');
  const [tab] = await Promise.all([page.waitForEvent('popup'), support.click()]);
  await tab.waitForSelector('#email');
  assert.equal(new URL(tab.url()).pathname, '/support/index.html');
  assert.equal(await tab.getAttribute('#email', 'href'), 'mailto:okdineshh@gmail.com');
  assert.match(await tab.getAttribute('.primary', 'href'), /^mailto:okdineshh@gmail\.com(\?|$)/);
  await pauseState('suspended');
  await Promise.all([tab.waitForEvent('close', { timeout: 5000 }), tab.click('#return')]);
  await page.bringToFront();
  assert.ok(await page.isVisible('#menu'));
  assert.equal(await music.inputValue(), '27');
  await pauseState('suspended');
  await page.click('#resume');
  await page.waitForSelector('#hud');
  await pauseState('running');
  await musicGain(0.27);
  await key.press('b');
  await musicGain(0);
  await key.press('b');
  await musicGain(0.27);
  assert.equal(await page.evaluate(() => musicProbe.starts), 1, 'Expected one continuous music loop');
  assert.deepEqual(errors, []);
  console.log('Music, pause, support, return, and resume passed');
} catch (error) {
  console.error(
    errors,
    await page
      .evaluate(() => ({
        starts: window.musicProbe?.starts,
        state: window.musicProbe?.track?.context.state,
        gains: window.musicProbe?.gains?.map((gain) => gain.value),
        camera: window.game?.read(),
      }))
      .catch(() => null),
  );
  throw error;
} finally {
  await browser.close();
}
