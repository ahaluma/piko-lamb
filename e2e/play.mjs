/**
 * Play tests in a real (headless) browser: they use the built game the way a child does, by
 * tapping, and catch what unit tests can't see (an empty screen after coming back, speech that
 * goes on behind the turn picture).
 *
 *   npm run build && npm run test:e2e
 *   node e2e/play.mjs anotherWay            only the scenarios named
 *   SHOTS=/tmp/shots npm run test:e2e       also saves pictures of the scenes
 *
 * Each scenario has its own browser tab. Speech is replaced by a fast
 * fake that also notices lines spoken over each other. Chrome is taken from CHROME_PATH or the
 * usual places (GitHub's Ubuntu runners have Google Chrome installed).
 *
 * The rebuild adds a scenario with every step: so far the pages, the frame of the game, a
 * round on the map, the automatic door with Piko's help, the plank bridge and the seesaw bridge.
 */
import { existsSync } from 'node:fs';
import { preview } from 'vite';
import { chromium } from 'playwright-core';

const started = Date.now();
const CHROME = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/opt/pw-browsers/chromium'].find((p) => p && existsSync(p));
if (!CHROME) throw new Error('No Chrome found: set CHROME_PATH');
if (!existsSync('dist/index.html')) throw new Error('Build first: npm run build');

// ---------- page helpers ----------

const PROFILE = { id: 'x', name: 'Mia', age: 4, gender: 'girl', avatar: { type: 'animal', id: 'fox' }, countsTo: 5, dailyMinutes: 60, lang: 'de', createdAt: 1 };

async function openPage(browser, url, { viewport = { width: 1280, height: 720 }, phone = false, rounds = 0, skills = {} } = {}) {
  const page = await browser.newPage({ viewport, ...(phone ? { hasTouch: true, isMobile: true } : {}) });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message + (process.env.STACK ? ' @ ' + e.stack.split('\n').slice(1, 4).join(' | ') : '')));
  // The game reports what it caught itself (a step that hung, a broken step) as a warning.
  page.on('console', (m) => m.text().includes('[piko]') && errors.push(m.text().split('\n')[0]));
  await page.addInitScript(() => {
    window.__said = [];
    window.__overlap = [];
    window.__cancelled = 0;
    let busy = null;
    speechSynthesis.speak = (u) => {
      if (busy) window.__overlap.push(`${busy.text} || ${u.text}`);
      busy = u;
      window.__said.push(u.text);
      setTimeout(() => {
        if (busy === u) busy = null;
        u.onend?.();
      }, 25 * u.text.length);
    };
    speechSynthesis.cancel = () => {
      window.__cancelled += 1;
      busy = null;
    };
  });
  await page.goto(url);
  await page.evaluate((profile) => {
    localStorage.clear();
    localStorage.setItem('piko.profiles', JSON.stringify([profile]));
  }, PROFILE);
  if (rounds) await page.evaluate(([n, skills]) => localStorage.setItem('piko.learner.x', JSON.stringify({ version: 2, missionsCompleted: n, skills, history: [] })), [rounds, skills]);
  await page.reload();
  const tap = (selector) => (phone ? page.tap(selector) : page.click(selector));
  return { page, errors, tap };
}

async function waitFor(page, fn, what, timeout = 20000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (await page.evaluate(fn)) return;
    await page.waitForTimeout(100);
  }
  const state = await page
    .evaluate(() => {
      const g = globalThis.__piko?.game;
      return JSON.stringify({
        scenes: g?.scene.getScenes(true).map((x) => x.scene.key),
        canvas: g ? [g.canvas.width, g.canvas.height, Math.round(g.scale.displaySize.width)] : null,
        paused: g?.isPaused,
        body: document.body.className,
        said: window.__said,
      });
    })
    .catch((err) => `no state: ${err.message}`);
  throw new Error(`timed out: ${what} | ${state}`);
}

/** With SHOTS=<folder> every scenario leaves pictures of its scenes there. */
async function shot(page, name) {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
}

function check(cond, msg) {
  if (!cond) throw new Error(msg);
}

/** The game is on: both scenes run and the canvas fills the window. */
const gameShows = () => {
  const g = globalThis.__piko?.game;
  if (!g || document.body.className !== 'mode-game') return false;
  const keys = g.scene.getScenes(true).map((s) => s.scene.key);
  const box = g.canvas.getBoundingClientRect();
  return keys.includes('Map') && keys.includes('Hud') && box.width >= innerWidth - 2 && box.height >= innerHeight - 2;
};
const pagesShow = () => document.body.className.includes('mode-page') && document.getElementById('game').hidden && !!document.querySelector('.player');

/** Taps the Home button of the game (top left, in game coordinates). */
async function tapHome(page, phone) {
  const p = await page.evaluate(() => {
    const g = globalThis.__piko.game;
    const r = g.canvas.getBoundingClientRect();
    const k = r.width / g.scale.width;
    return { x: r.left + 76 * k, y: r.top + 76 * k };
  });
  if (phone) await page.touchscreen.tap(p.x, p.y);
  else await page.mouse.click(p.x, p.y);
}

async function finish(page, errors) {
  const overlap = await page.evaluate(() => window.__overlap);
  check(!overlap.length, `speech overlapped: ${overlap.join(' / ')}`);
  check(!errors.length, `page errors: ${errors.join(' / ')}`);
  await page.close();
}

// ---------- scenarios ----------

/** Start from the child's picture, go home, start again: the game shows every time. */
async function startAndComeBack(browser, url) {
  const { page, errors, tap } = await openPage(browser, url);
  for (let turn = 1; turn <= 3; turn++) {
    await tap('.player');
    await waitFor(page, gameShows, `the game shows (start ${turn})`);
    await page.waitForTimeout(300);
    await tapHome(page, false);
    await waitFor(page, pagesShow, `back on the landing page (start ${turn})`);
  }
  const said = await page.evaluate(() => window.__said);
  check(said.length === 3 && said.every((s) => s.includes('Mia')), `Piko greets the child by name at every start, said: ${said.join(' / ')}`);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('piko.playtime.x') ?? 'null'));
  check(stored && Object.values(stored.days)[0] > 0, 'play time is counted');
  check(!(await page.evaluate(() => Object.keys(localStorage).some((k) => k.includes('mission')))), 'no round is stored');
  await finish(page, errors);
}

/** A phone held upright: the turn picture covers the game and the game waits; turned, it goes on. */
async function turnThePhone(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, { viewport: { width: 390, height: 844 }, phone: true });
  await tap('.player');
  await waitFor(page, () => globalThis.__piko?.game?.isPaused === true, 'the game waits behind the turn picture');
  check(await page.evaluate(() => getComputedStyle(document.getElementById('rotate')).display === 'flex'), 'the turn picture shows');
  check((await page.evaluate(() => window.__cancelled)) > 0, 'the voice stops behind the turn picture');
  await page.setViewportSize({ width: 844, height: 390 });
  await waitFor(page, () => globalThis.__piko.game.isPaused === false, 'the game goes on in landscape');
  await waitFor(page, gameShows, 'the game fills the turned screen');
  check(await page.evaluate(() => getComputedStyle(document.getElementById('rotate')).display === 'none'), 'the turn picture is gone');
  await tapHome(page, true);
  await waitFor(page, pagesShow, 'back on the landing page');
  await finish(page, errors);
}

/** The parent area opens behind its question and lets a parent try the game without a profile. */
async function parentsTryTheGame(browser, url) {
  const { page, errors } = await openPage(browser, url);
  await page.goto(`${url}#eltern`);
  const question = await page.textContent('#parents');
  const [a, b] = question.match(/\d+/g).map(Number);
  await page.fill('#parents input', String(a * b));
  await page.click('#parents button.primary');
  await page.waitForSelector('#parents .card');
  check((await page.textContent('#parents')).includes('Mia'), 'the parent area lists the child');
  await page.click('text=▶');
  await waitFor(page, gameShows, 'the game shows for a guest');
  await tapHome(page, false);
  await waitFor(page, () => document.body.className.includes('mode-page') && !document.getElementById('parents').hidden, 'back in the parent area');
  check(!(await page.evaluate(() => Object.keys(localStorage).some((k) => k.includes('guest')))), 'a guest leaves nothing on the device');
  await finish(page, errors);
}

const phaseIs = (page, phase) => page.evaluate((p) => globalThis.__piko.game.scene.getScene('Map')?.round?.phase === p, phase);

/** Taps a place of the map, or the middle of a bridge. */
async function tapPlace(page, id) {
  const p = await page.evaluate((x) => globalThis.__piko.game.scene.getScene('Map').screenOf(x), id);
  check(p.x > 0 && p.x < page.viewportSize().width && p.y > 0 && p.y < page.viewportSize().height, `place ${id} is on the screen (${Math.round(p.x)}, ${Math.round(p.y)})`);
  await page.mouse.click(p.x, p.y);
}

const doorReady = () => {
  const g = globalThis.__piko.game;
  return g.scene.isActive('Door') && g.scene.getScene('Door').busy === false;
};
const doorState = (page) =>
  page.evaluate(() => {
    const d = globalThis.__piko.game.scene.getScene('Door');
    return { ...d.door, start: d.door.start, free: d.free.length, shown: d.shown.filter((b) => b.alpha === 1).length, digit: d.digit?.text ?? null, hidden: d.show.hidden, tube: d.task.params.tube, type: d.task.type };
  });

/** Drags one ball from the basket into the slot, the way a finger does. */
async function throwBall(page) {
  const [from, to] = await page.evaluate(() => {
    const d = globalThis.__piko.game.scene.getScene('Door');
    return [d.screenOf('ball'), d.screenOf('slot')];
  });
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, from.y - 60, { steps: 3 });
  await page.mouse.move(to.x, to.y - 8, { steps: 3 });
  await page.mouse.up();
}

async function pressButton(page) {
  const at = await page.evaluate(() => globalThis.__piko.game.scene.getScene('Door').screenOf('button'));
  await page.mouse.click(at.x, at.y);
}

/**
 * Plays the automatic door that is on. With `wrongFirst` the child first throws in one ball too
 * many and sees the balls come back; then it throws in the right amount and the door opens.
 */
async function playDoor(page, { wrongFirst = false } = {}) {
  await waitFor(page, doorReady, 'the door is ready for the child', 40000);
  const start = await doorState(page);
  const need = start.target - start.inside;
  check(need >= 1 && start.basket > need, `the basket holds more balls than needed (${start.basket} for ${need})`);
  if (wrongFirst) {
    for (let i = 0; i < need + 1; i++) await throwBall(page);
    check((await doorState(page)).inside === start.inside + need + 1, 'one ball too many is in the machine: nothing stops at the right amount');
    await pressButton(page);
    await page.waitForTimeout(100);
    check(await page.evaluate(() => globalThis.__piko.game.scene.getScene('Door').busy), 'a wrong answer gets a reaction at once');
    await waitFor(page, doorReady, 'the balls are back in the basket', 40000);
    const again = await doorState(page);
    check(!again.open && again.mistakes === 1, 'the door stays closed after a wrong answer');
    check(again.inside === start.inside && again.basket === start.basket && again.free === start.basket, `the machine and the basket are as at the start (${again.inside} inside, ${again.free} in the basket)`);
  }
  for (let i = 0; i < need; i++) await throwBall(page);
  await pressButton(page);
  await waitFor(page, () => !globalThis.__piko.game.scene.isActive('Door') && globalThis.__piko.game.scene.isActive('Map'), 'through the door, down the slide and back on the map', 60000);
  return start;
}

/** Plays the round that is on: taps the next place on the way, again and again, until home. */
async function playHome(page, what) {
  await waitFor(page, () => globalThis.__piko.game.scene.getScene('Map')?.round?.phase === 'map', `${what}: the child may walk`, 30000);
  for (let taps = 0; taps < 30; taps++) {
    if (await phaseIs(page, 'end')) return taps;
    if (await phaseIs(page, 'map')) {
      const next = await page.evaluate(() => globalThis.__piko.game.scene.getScene('Map').nextPlace());
      await tapPlace(page, next);
    }
    await waitFor(page, () => ['map', 'end'].includes(globalThis.__piko.game.scene.getScene('Map').round.phase) || ['Door', 'Planks', 'Seesaw'].some((k) => globalThis.__piko.game.scene.isActive(k)), `${what}: the walk ends (tap ${taps + 1})`, 40000);
    const closeUp = await page.evaluate(() => ['Door', 'Planks', 'Seesaw'].find((k) => globalThis.__piko.game.scene.isActive(k)) ?? null);
    if (closeUp) {
      await { Door: playDoor, Planks: playPlanks, Seesaw: playSeesaw }[closeUp](page);
      await waitFor(page, () => ['map', 'walking', 'home', 'end'].includes(globalThis.__piko.game.scene.getScene('Map').round.phase), `${what}: the map goes on after the ${closeUp}`, 40000);
    }
  }
  throw new Error(`${what}: not home after 30 taps`);
}

/** Taps the big "next" button (bottom right, in game coordinates). */
async function tapNext(page) {
  await waitFor(page, () => !!globalThis.__piko.game.scene.getScene('Hud').next, 'the next button shows');
  await page.waitForTimeout(500);
  const p = await page.evaluate(() => {
    const g = globalThis.__piko.game;
    const r = g.canvas.getBoundingClientRect();
    const k = r.width / g.scale.width;
    return { x: r.left + (g.scale.width - 120) * k, y: r.top + (g.scale.height - 110) * k };
  });
  await page.mouse.click(p.x, p.y);
}

/**
 * A child's first round: Piko explains, the hand points, the child taps home and comes to the
 * automatic door. One wrong answer, then the right one, down the slide and home. Then the next round.
 */
async function firstRoundOnTheMap(browser, url) {
  const { page, errors, tap } = await openPage(browser, url);
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  check(await phaseIs(page, 'intro'), 'the round starts with the greeting');
  const first = await page.evaluate(() => {
    const m = globalThis.__piko.game.scene.getScene('Map');
    return { nodes: m.mission.nodes.length, goal: m.mission.goal, seed: m.mission.seed };
  });
  // A tap during the greeting does nothing: the child cannot walk off while Piko talks.
  await tapPlace(page, first.goal);
  check(await phaseIs(page, 'intro'), 'a tap during the greeting is ignored');
  await waitFor(page, () => globalThis.__piko.game.scene.getScene('Map').round.phase === 'map', 'the greeting ends', 30000);
  check(await page.evaluate(() => globalThis.__piko.game.scene.getScene('Map').signs.some((s) => s.isHand)), 'the hand shows where to tap in the first round');
  // The child taps home right away: the way is closed at the village, so the walk stops there.
  await tapPlace(page, first.goal);
  await waitFor(page, () => globalThis.__piko.game.scene.getScene('Map').round.phase !== 'map', 'the child walks');
  check(!(await page.evaluate(() => globalThis.__piko.game.scene.getScene('Map').signs.length)), 'the hand is gone after the tap');
  // The walk ends at the village: the close-up of the automatic door opens.
  const saidBefore = (await page.evaluate(() => window.__said)).length;
  await waitFor(page, doorReady, 'the door is ready for the child', 40000);
  const door = await doorState(page);
  check((await page.evaluate(() => window.__said)).length === saidBefore, 'nobody speaks at the door');
  check(door.digit ? door.digit === String(door.target) : door.shown === door.target, `the display shows the question without sound (${door.type})`);
  check(await page.evaluate(() => !!globalThis.__piko.game.scene.getScene('Door').arrow), 'an arrow points at the slot');
  await shot(page, 'door-1-question');
  // A ball let go beside the slot rolls back: nothing is thrown in by accident.
  const miss = await page.evaluate(() => globalThis.__piko.game.scene.getScene('Door').screenOf('ball'));
  await page.mouse.move(miss.x, miss.y);
  await page.mouse.down();
  await page.mouse.move(miss.x - 120, miss.y - 160, { steps: 3 });
  await page.mouse.up();
  check((await doorState(page)).inside === door.inside, 'a ball let go beside the slot is not thrown in');
  await page.waitForTimeout(400);
  await playDoor(page, { wrongFirst: true });
  await waitFor(page, () => globalThis.__piko.game.scene.getScene('Map').round.phase === 'end', 'the child comes home', 60000);
  const home = await page.evaluate(() => {
    const m = globalThis.__piko.game.scene.getScene('Map');
    const goal = m.byId[m.mission.goal];
    const learner = JSON.parse(localStorage.getItem('piko.learner.x'));
    return { far: Math.hypot(m.child.x - goal.x * 170, m.child.y - goal.y * 170), open: m.round.solved.size, stored: learner.missionsCompleted, history: learner.history };
  });
  check(home.far < 140, `the child stands at home (${Math.round(home.far)} px away)`);
  check(home.open >= 1, 'the door on the way is open');
  check(home.stored === 1, `the round is counted, stored: ${home.stored}`);
  check(home.history.length === 1 && home.history[0].solved && home.history[0].mistakes === 1, `the learner model knows: solved after one wrong answer (${JSON.stringify(home.history)})`);
  await tapNext(page);
  await waitFor(page, () => { const m = globalThis.__piko.game.scene.getScene('Map'); return m.round.phase === 'intro' || m.round.phase === 'map'; }, 'a new round starts');
  const second = await page.evaluate(() => globalThis.__piko.game.scene.getScene('Map').mission.seed);
  check(second !== first.seed, 'the next round is a new one');
  check(!(await page.evaluate(() => globalThis.__piko.game.scene.getScene('Hud').next)), 'the next button is gone');
  await playHome(page, 'second round');
  check((await page.evaluate(() => JSON.parse(localStorage.getItem('piko.learner.x')).missionsCompleted)) === 2, 'the second round is counted');
  await tapHome(page, false);
  await waitFor(page, pagesShow, 'back on the landing page');
  await finish(page, errors);
}

// ---------- the plank bridge ----------

const planksReady = () => {
  const g = globalThis.__piko.game;
  return g.scene.isActive('Planks') && g.scene.getScene('Planks').busy === false;
};
const planksState = (page) =>
  page.evaluate(() => {
    const s = globalThis.__piko.game.scene.getScene('Planks');
    return { open: [...s.deck.open], mistakes: s.deck.mistakes, help: s.help.level, canFail: s.help.canFail, board: s.choices.length, wanted: s.task.params.choices.length, type: s.task.type, arrow: !!s.arrow, back: !!s.back, won: s.won };
  });

/** Drags a plank of the board ('right' or 'wrong' for the next gap) to the gap, or `beside` it, the way a finger does. */
async function dragPlank(page, which, { beside = false } = {}) {
  const [from, gap] = await page.evaluate((w) => {
    const s = globalThis.__piko.game.scene.getScene('Planks');
    return [s.screenOf(w), s.screenOf('gap')];
  }, which);
  check(from && gap, `there is a ${which} plank on the board and a gap`);
  const to = beside ? { x: gap.x, y: gap.y - 230 } : { x: gap.x, y: gap.y - 6 };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 3 });
  await page.mouse.move(to.x, to.y, { steps: 3 });
  await page.mouse.up();
}

/** Lays the right plank into every gap and waits until the slide is over and the map is back. */
async function playPlanks(page) {
  for (let i = 0; i < 6; i++) {
    await waitFor(page, () => !globalThis.__piko.game.scene.isActive('Planks') || globalThis.__piko.game.scene.getScene('Planks').won || globalThis.__piko.game.scene.getScene('Planks').busy === false, 'the bridge is ready for the child', 60000);
    if (!(await page.evaluate(() => globalThis.__piko.game.scene.isActive('Planks'))) || (await planksState(page)).won) break;
    await dragPlank(page, 'right');
    await page.waitForTimeout(350);
  }
  await waitFor(page, () => !globalThis.__piko.game.scene.isActive('Planks'), 'both are over the bridge and down the slide', 60000);
}

/** Starts a round that has a bridge of `kind` with a task of `type`, and walks to the bridge (doors on the way are played). */
async function walkToBridge(page, kind, type) {
  const scene = { planks: 'Planks', seesaw: 'Seesaw' }[kind];
  await waitFor(page, () => globalThis.__piko.game.scene.getScene('Map')?.round?.phase === 'map', 'the first greeting ends', 30000);
  const seed = await page.evaluate(([kind, want]) => {
    const { app } = globalThis.__piko;
    for (let s = 1; s < 4000; s++) {
      const m = app.newMission(s);
      if (m.edges.some((e) => e.obstacle?.kind === kind && m.tasks[e.obstacle.taskId].type === want)) return s;
    }
    return null;
  }, [kind, type]);
  check(seed !== null, `some round has a ${kind} bridge with ${type}`);
  await page.evaluate((seed) => {
    globalThis.__piko.director.clear();
    globalThis.__piko.game.scene.start('Map', { seed });
  }, seed);
  await page.waitForTimeout(300);
  await waitFor(page, () => globalThis.__piko.game.scene.getScene('Map')?.round?.phase === 'map', 'the greeting ends', 40000);
  const bridge = await page.evaluate(([kind, want]) => {
    const m = globalThis.__piko.game.scene.getScene('Map');
    return m.mission.edges.find((e) => e.obstacle?.kind === kind && m.mission.tasks[e.obstacle.taskId].type === want).id;
  }, [kind, type]);
  for (let i = 0; i < 8; i++) {
    await tapPlace(page, bridge);
    await waitFor(page, () => ['Door', 'Planks', 'Seesaw'].some((k) => globalThis.__piko.game.scene.isActive(k)) || globalThis.__piko.game.scene.getScene('Map').round.phase === 'map', 'the walk ends', 40000);
    if (await page.evaluate((k) => globalThis.__piko.game.scene.isActive(k), scene)) return bridge;
    if (await page.evaluate(() => globalThis.__piko.game.scene.isActive('Door'))) {
      await playDoor(page);
      await waitFor(page, () => globalThis.__piko.game.scene.getScene('Map').round.phase === 'map', 'the map goes on after the door', 40000);
    }
  }
  throw new Error(`the ${kind} bridge was not reached`);
}

/**
 * The plank bridge with a pattern: the question shows without a word, a plank let go beside the
 * gap goes back, a wrong plank falls back and is noticed. Piko helps one level at a time: his
 * hand shows the way, then he lays a plank himself (the wrong one here), then comes the rescue
 * or the offer of another way. Over the bridge, down the slide, on to the far bank and home.
 */
async function plankBridge(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, { rounds: 12 });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  const bridge = await walkToBridge(page, 'planks', 'pattern-row');
  const saidBefore = (await page.evaluate(() => window.__said)).length;
  await waitFor(page, planksReady, 'the bridge is ready for the child', 40000);
  const start = await planksState(page);
  check((await page.evaluate(() => window.__said)).length === saidBefore, 'nobody speaks at the bridge');
  check(start.open.length >= 1 && start.board === start.wanted && start.arrow, `gaps, the planks of the board and an arrow show the question (${JSON.stringify(start)})`);
  await shot(page, 'planks-1-question');

  await dragPlank(page, 'right', { beside: true });
  await page.waitForTimeout(500);
  const beside = await planksState(page);
  check(beside.open.length === start.open.length && beside.mistakes === 0 && beside.board === start.board, 'a plank let go beside the gap goes back to the board and is no mistake');

  await dragPlank(page, 'wrong');
  await page.waitForTimeout(150);
  check(await page.evaluate(() => globalThis.__piko.game.scene.getScene('Planks').busy), 'a wrong plank gets a reaction at once');
  await waitFor(page, planksReady, 'first mistake: the child may go on', 40000);
  const first = await planksState(page);
  check(first.mistakes === 1 && first.open.length === start.open.length && first.board === start.board, 'the wrong plank is back on the board and the gap is open');
  check(first.help === 1 && first.arrow, 'after the first mistake the hand shows the way, and the arrow is back');

  // Piko's try: here he takes the wrong plank (he is right only about every second time).
  await page.evaluate(() => {
    window.__random = Math.random;
    Math.random = () => 0.9;
  });
  const before = (await page.evaluate(() => window.__said)).length;
  await dragPlank(page, 'wrong');
  await page.waitForTimeout(150);
  await waitFor(page, planksReady, 'second mistake: the child may go on', 60000);
  await page.evaluate(() => (Math.random = window.__random));
  const second = await planksState(page);
  check(second.help === 2 && (await page.evaluate(() => window.__said)).length === before + 1, 'after the second mistake Piko says that he tries');
  check(second.mistakes === 2 && second.open.length === start.open.length, `Piko's wrong plank fell back and is not the child's mistake (${JSON.stringify(second)})`);
  await shot(page, 'planks-2-piko-tried');

  await dragPlank(page, 'wrong');
  await page.waitForTimeout(150);
  await waitFor(page, () => !globalThis.__piko.game.scene.isActive('Planks') || globalThis.__piko.game.scene.getScene('Planks').won || globalThis.__piko.game.scene.getScene('Planks').busy === false, 'third mistake: the game goes on', 60000);
  const third = await planksState(page);
  if (start.canFail) {
    check(third.help === 4 && third.back && third.open.length === start.open.length, 'where there is another way, Piko offers it and lays nothing himself');
  } else {
    check(third.help === 3 && third.open.length === start.open.length - 1, 'with no other way, the right plank goes into the gap by itself');
  }
  await shot(page, 'planks-3-last-help');
  await playPlanks(page);
  await waitFor(page, () => globalThis.__piko.game.scene.getScene('Map').round.phase !== 'reward', 'the map is back');
  const after = await page.evaluate((bridge) => {
    const m = globalThis.__piko.game.scene.getScene('Map');
    const e = m.mission.edges.find((x) => x.id === bridge);
    return { open: m.round.solved.has(e.obstacle.taskId), at: m.round.at, ends: [e.from, e.to], result: m.round.results.at(-1) };
  }, bridge);
  check(after.open && after.ends.includes(after.at), `the bridge is whole and the child is on its far side (${JSON.stringify(after)})`);
  check(after.result.solved && after.result.mistakes === 3 && after.result.taskType === 'pattern-row', `the round knows: solved after three mistakes (${JSON.stringify(after.result)})`);
  await page.waitForTimeout(1200);
  await shot(page, 'planks-4-far-bank');
  await playHome(page, 'after the bridge');
  const history = await page.evaluate(() => JSON.parse(localStorage.getItem('piko.learner.x')).history);
  check(history.some((h) => h.taskType === 'pattern-row' || h.type === 'pattern-row' || h.skill === 'pattern'), `the learner model keeps the bridge (${JSON.stringify(history).slice(0, 300)})`);
  await finish(page, errors);
}

/** The plank bridge with numbers in order: the planks show amounts, and the child lays the missing number. */
async function numberBridge(browser, url) {
  // A child that counts well: number rows open when counting is at level 2.
  const skill = (level) => ({ level, attempts: 6, successes: 6, recent: [], fails: 0, eased: false, review: null });
  const { page, errors, tap } = await openPage(browser, url, { rounds: 12, skills: { count: skill(2), 'number-sequence': skill(2) } });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await walkToBridge(page, 'planks', 'number-row');
  await waitFor(page, planksReady, 'the bridge is ready for the child', 40000);
  const start = await planksState(page);
  check(start.type === 'number-row' && start.open.length >= 1, 'numbers are missing on the bridge');
  await shot(page, 'planks-5-numbers');
  await playPlanks(page);
  const result = await page.evaluate(() => globalThis.__piko.game.scene.getScene('Map').round.results.at(-1));
  check(result.solved && result.mistakes === 0 && result.maxHelp === 0, `laid right at once, without help (${JSON.stringify(result)})`);
  await finish(page, errors);
}

// ---------- the seesaw bridge ----------

const seesawReady = () => {
  const g = globalThis.__piko.game;
  return g.scene.isActive('Seesaw') && g.scene.getScene('Seesaw').busy === false;
};
const seesawOver = () => !globalThis.__piko.game.scene.isActive('Seesaw') || globalThis.__piko.game.scene.getScene('Seesaw').won;
const seesawState = (page) =>
  page.evaluate(() => {
    const s = globalThis.__piko.game.scene.getScene('Seesaw');
    return { near: [...s.see.near], far: s.task.params.far, count: s.task.params.count, pile: s.see.pile.length, mistakes: s.see.mistakes, help: s.help.level, canFail: s.help.canFail, difference: s.difference(), angle: s.angle, arrow: !!s.arrow, back: !!s.back, won: s.won };
  });

/** Drags a thing from `from` to `to` (names of the scene's screenOf), the way a finger does. */
async function dragThing(page, from, to) {
  // A thing that is still rolling to its place cannot be taken yet.
  let a = null;
  let b = null;
  for (let i = 0; i < 20 && !(a && b); i++) {
    [a, b] = await page.evaluate(([f, t]) => {
      const s = globalThis.__piko.game.scene.getScene('Seesaw');
      return [s.screenOf(f), s.screenOf(t)];
    }, [from, to]);
    if (!(a && b)) await page.waitForTimeout(60);
  }
  check(a && b, `there is something to drag from ${from} to ${to}`);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move((a.x + b.x) / 2, Math.min(a.y, b.y) - 50, { steps: 3 });
  await page.mouse.move(b.x, b.y, { steps: 3 });
  await page.mouse.up();
  await page.waitForTimeout(260);
}

/** Makes the near basket hold what the far one holds, thing by thing, and waits until the slide is over. */
async function playSeesaw(page) {
  for (let i = 0; i < 30; i++) {
    await waitFor(page, () => !globalThis.__piko.game.scene.isActive('Seesaw') || globalThis.__piko.game.scene.getScene('Seesaw').won || globalThis.__piko.game.scene.getScene('Seesaw').busy === false, 'the seesaw is ready for the child', 60000);
    if (await page.evaluate(seesawOver)) break;
    const [kind, d] = Object.entries((await seesawState(page)).difference)[0] ?? [];
    if (!kind) {
      await page.waitForTimeout(300); // level: it is judged after a still moment
      continue;
    }
    await (d > 0 ? dragThing(page, `take:${kind}`, 'pile') : dragThing(page, `put:${kind}`, 'basket'));
  }
  await waitFor(page, () => !globalThis.__piko.game.scene.isActive('Seesaw'), 'both are over the seesaw and down the slide', 60000);
}

/**
 * The seesaw bridge: the far basket shows the amount and the tilt shows that something is
 * missing, without a word. Nothing stops at the right amount: one apple too many tips the board
 * the other way and is noticed. Piko's hand shows the steps; then Piko fills the basket himself,
 * counts aloud and is one off. The child sets it right: level, across, down the slide.
 */
async function seesawBridge(browser, url) {
  const skill = (level) => ({ level, attempts: 6, successes: 6, recent: [], fails: 0, eased: false, review: null });
  const { page, errors, tap } = await openPage(browser, url, { rounds: 12, skills: { count: skill(2), 'compare-sets': skill(1) } });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  const bridge = await walkToBridge(page, 'seesaw', 'balance');
  const saidBefore = (await page.evaluate(() => window.__said)).length;
  await waitFor(page, seesawReady, 'the seesaw is ready for the child', 40000);
  const start = await seesawState(page);
  check((await page.evaluate(() => window.__said)).length === saidBefore, 'nobody speaks at the seesaw');
  check(start.near.length === 0 && start.angle > 0 && start.arrow && start.pile > start.count, `the far side is down, the near basket empty, and the pile holds more than needed (${JSON.stringify(start)})`);
  await shot(page, 'seesaw-1-question');

  // A thing let go beside the basket goes back to the pile.
  await dragThing(page, 'thing', 'pile');
  check((await seesawState(page)).near.length === 0, 'a thing let go beside the basket is not put in');

  // One too many: the board tips the other way, and that is noticed.
  const kind = Object.keys(start.far)[0];
  for (let i = 0; i < start.count + 1; i++) await dragThing(page, `put:${kind}`, 'basket');
  check((await seesawState(page)).near.length === start.count + 1, 'one thing too many is in the basket: nothing stops at the right amount');
  await page.waitForTimeout(1500);
  await waitFor(page, seesawReady, 'first mistake: the child may go on', 40000);
  const first = await seesawState(page);
  check(first.angle < 0 && first.mistakes === 1 && !first.won, `the near side is down and the board is no bridge (${JSON.stringify(first)})`);
  check(first.help === 1, 'after the first mistake the hand shows the steps');
  await shot(page, 'seesaw-2-too-many');

  // Still wrong: Piko has a try, counts aloud, and is one off here.
  await page.evaluate(() => {
    window.__random = Math.random;
    Math.random = () => 0.9;
  });
  const before = (await page.evaluate(() => window.__said)).length;
  await dragThing(page, `put:${kind}`, 'basket');
  await page.waitForTimeout(1500);
  await waitFor(page, seesawReady, 'second mistake: the child may go on', 60000);
  await page.evaluate(() => (Math.random = window.__random));
  const second = await seesawState(page);
  const words = (await page.evaluate(() => window.__said)).slice(before);
  check(second.help === 2 && second.mistakes === 2, `after the second mistake Piko tries, and his try is not the child's mistake (${JSON.stringify(second)})`);
  check(Math.abs(second.near.length - start.count) === 1 && !second.won, `Piko put in ${second.near.length} for ${start.count}: one off`);
  check(words.length === second.near.length + 1, `Piko says that he tries and counts every thing aloud (${words.join(' / ')})`);
  await shot(page, 'seesaw-3-piko-tried');

  await playSeesaw(page);
  const after = await page.evaluate((bridge) => {
    const m = globalThis.__piko.game.scene.getScene('Map');
    const e = m.mission.edges.find((x) => x.id === bridge);
    return { open: m.round.solved.has(e.obstacle.taskId), at: m.round.at, ends: [e.from, e.to], result: m.round.results.at(-1) };
  }, bridge);
  check(after.open && after.ends.includes(after.at), `the seesaw is a bridge and the child is on its far side (${JSON.stringify(after)})`);
  check(after.result.solved && after.result.mistakes === 2 && after.result.maxHelp === 2 && after.result.taskType === 'balance', `the round knows: solved after two mistakes with Piko's try (${JSON.stringify(after.result)})`);
  await page.waitForTimeout(1200);
  await shot(page, 'seesaw-4-far-bank');
  await finish(page, errors);
}

/** A big round with detours and a bridge: every tap leads on, the camera keeps the child in view. */
async function bigRoundOnTheMap(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, { rounds: 12 });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  const size = await page.evaluate(() => globalThis.__piko.game.scene.getScene('Map').mission.nodes.length);
  check(size >= 8, `a child with 12 rounds gets a big round (${size} places)`);
  const taps = await playHome(page, 'big round');
  check(taps >= 2, `a big round needs several taps (${taps})`);
  const seen = await page.evaluate(() => {
    const m = globalThis.__piko.game.scene.getScene('Map');
    const v = m.cameras.main.worldView;
    return { child: v.contains(m.child.x, m.child.y), all: m.round.solved.size, zoom: m.cameras.main.zoom };
  });
  check(seen.child, 'the child is on the screen at the end');
  check(seen.zoom >= 0.5, `the map is never shrunk below finger size (zoom ${seen.zoom})`);
  await finish(page, errors);
}

const helpLevel = (page) => page.evaluate(() => globalThis.__piko.game.scene.getScene('Door').help.level);

/** One wrong answer: one ball too many, the button, and wait until the child may go on (after Piko's help). */
async function answerWrong(page, what) {
  const d = await doorState(page);
  const need = d.target - d.inside;
  // After Piko's try or with balls inside already: add until it is one too many (or empty-handed when it is right now).
  for (let i = 0; i < Math.max(1, need + 1); i++) await throwBall(page);
  await pressButton(page);
  await page.waitForTimeout(150);
  await waitFor(page, doorReady, `${what}: the child may go on`, 60000);
}

/**
 * Piko's help in a round with no other way: after the first mistake his hand shows the steps,
 * after the second he tries himself and counts aloud (and is wrong here), after the third the
 * right amount rolls in and the child only presses the button.
 */
async function pikoHelpsAtTheDoor(browser, url) {
  const { page, errors, tap } = await openPage(browser, url);
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await waitFor(page, () => globalThis.__piko.game.scene.getScene('Map').round.phase === 'map', 'the greeting ends', 30000);
  await tapPlace(page, await page.evaluate(() => globalThis.__piko.game.scene.getScene('Map').mission.goal));
  await waitFor(page, doorReady, 'the door is ready for the child', 40000);
  check((await helpLevel(page)) === 0, 'no help at the start');
  check(!(await page.evaluate(() => globalThis.__piko.game.scene.getScene('Door').help.canFail)), 'a first round has no other way');
  const start = await doorState(page);

  await answerWrong(page, 'first mistake');
  check((await helpLevel(page)) === 1, 'after the first mistake the hand shows the steps');
  check((await doorState(page)).inside === start.inside, 'the hand throws nothing in');

  // Piko's try: here he is one off (he is right only about every second time).
  await page.evaluate(() => {
    window.__random = Math.random;
    Math.random = () => 0.9;
  });
  const saidBefore = (await page.evaluate(() => window.__said)).length;
  await answerWrong(page, 'second mistake');
  await page.evaluate(() => (Math.random = window.__random));
  check((await helpLevel(page)) === 2, 'after the second mistake Piko tries himself');
  const tried = await doorState(page);
  const thrown = tried.inside - start.inside;
  const need = start.target - start.inside;
  check(thrown >= 1 && Math.abs(thrown - need) === 1, `Piko threw ${thrown} for ${need}: one off`);
  const words = (await page.evaluate(() => window.__said)).slice(saidBefore);
  check(words.length === thrown + 1, `Piko says that he tries and counts every ball aloud (${words.join(' / ')})`);
  check(!tried.open, 'Piko does not press the button');
  check(await page.evaluate(() => !!globalThis.__piko.game.scene.getScene('Door').pointer), 'a hand points at the button');
  await shot(page, 'help-2-piko-tried');

  // The child trusts Piko and presses: not right. Now the right amount rolls in by itself.
  await pressButton(page);
  await page.waitForTimeout(150);
  await waitFor(page, doorReady, 'third mistake: the child may go on', 60000);
  check((await helpLevel(page)) === 3, 'after the third mistake comes the rescue');
  const rescued = await doorState(page);
  check(rescued.inside === rescued.target && !rescued.open, 'the right amount is in the machine, the door still closed');
  check(await page.evaluate(() => !!globalThis.__piko.game.scene.getScene('Door').blink), 'the button blinks');
  await shot(page, 'help-3-rescue');
  await pressButton(page);
  await waitFor(page, () => globalThis.__piko.game.scene.getScene('Map').round.phase === 'end', 'through the door and home', 90000);
  const history = await page.evaluate(() => JSON.parse(localStorage.getItem('piko.learner.x')).history);
  check(history.length === 1 && history[0].solved && history[0].mistakes === 3 && history[0].maxHelp === 3, `the learner model knows it was the rescue (${JSON.stringify(history)})`);
  await finish(page, errors);
}

/** After a pause without a move, Piko's hand shows the steps by itself. */
async function pikoHelpsAfterAPause(browser, url) {
  const { page, errors, tap } = await openPage(browser, url);
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  await waitFor(page, () => globalThis.__piko.game.scene.getScene('Map').round.phase === 'map', 'the greeting ends', 30000);
  await tapPlace(page, await page.evaluate(() => globalThis.__piko.game.scene.getScene('Map').mission.goal));
  await waitFor(page, doorReady, 'the door is ready for the child', 40000);
  await page.waitForTimeout(3000);
  check((await helpLevel(page)) === 0, 'no help in the first seconds');
  await waitFor(page, () => globalThis.__piko.game.scene.getScene('Door').help.level === 1, 'the hand comes after a pause', 30000);
  await page.waitForTimeout(1100);
  await shot(page, 'help-1-hand');
  await waitFor(page, doorReady, 'the child may go on after the hand', 30000);
  const d = await doorState(page);
  check(d.inside === d.start && d.mistakes === 0, 'a pause is not a mistake and throws nothing in');
  await tapHome(page, false);
  await waitFor(page, pagesShow, 'back on the landing page');
  check(!(await page.evaluate(() => localStorage.getItem('piko.learner.x'))), 'a round that was left is not recorded');
  await finish(page, errors);
}

/**
 * A door that has a way around it: Piko never solves it. After his try he offers the other way;
 * the child goes back to the map, where the hand shows that way, and comes home on it.
 */
async function anotherWay(browser, url) {
  const { page, errors, tap } = await openPage(browser, url, { rounds: 12 });
  await tap('.player');
  await waitFor(page, gameShows, 'the game shows');
  // A round whose first choice has a village with a door on its short way.
  const found = await page.evaluate(() => {
    const { app, game } = globalThis.__piko;
    const make = app.newMission.bind(app);
    for (let seed = 1; seed < 400; seed++) {
      const m = make(seed);
      const first = m.choices[0];
      if (!first || m.tasks[first.short.taskId]?.obstacle !== 'door') continue;
      app.newMission = () => make(seed);
      game.scene.getScene('Map').scene.restart();
      return { seed, task: first.short.taskId };
    }
    return null;
  });
  check(found, 'a round with a door at a choice exists');
  await waitFor(page, () => globalThis.__piko.game.scene.getScene('Map').mission.seed !== undefined && globalThis.__piko.game.scene.getScene('Map').round.phase === 'map', 'the chosen round starts', 40000);
  await page.evaluate(() => delete globalThis.__piko.app.newMission);
  // Walk towards the door of the short way, solving what lies before it.
  let atDoor = false;
  for (let taps = 0; taps < 12 && !atDoor; taps++) {
    await waitFor(page, () => globalThis.__piko.game.scene.getScene('Map').round.phase === 'map' || globalThis.__piko.game.scene.isActive('Door'), 'on the way to the choice', 40000);
    if (await page.evaluate(() => globalThis.__piko.game.scene.isActive('Door'))) {
      await waitFor(page, doorReady, 'the door is ready', 40000);
      atDoor = await page.evaluate((id) => globalThis.__piko.game.scene.getScene('Door').task.id === id, found.task);
      if (!atDoor) await playDoor(page);
      continue;
    }
    const target = await page.evaluate((id) => {
      const m = globalThis.__piko.game.scene.getScene('Map');
      return m.mission.nodes.find((n) => n.obstacles?.some((o) => o.taskId === id)).id;
    }, found.task);
    await tapPlace(page, target);
    await page.waitForTimeout(300);
  }
  check(atDoor, 'the child stands at the door of the short way');
  check(await page.evaluate(() => globalThis.__piko.game.scene.getScene('Door').help.canFail), 'this door has a way around it');
  await answerWrong(page, 'first mistake');
  await answerWrong(page, 'second mistake');
  check((await helpLevel(page)) === 2, 'Piko tried');
  // Whatever Piko threw, the child makes it wrong and presses.
  const d = await doorState(page);
  if (d.inside === d.target) await throwBall(page);
  await pressButton(page);
  await page.waitForTimeout(150);
  await waitFor(page, doorReady, 'third mistake: the child may go on', 60000);
  check((await helpLevel(page)) === 4, 'Piko does not solve it: he offers the other way');
  const after = await doorState(page);
  check(!after.open && after.inside !== after.target, 'nothing was solved for the child');
  const back = await page.evaluate(() => globalThis.__piko.game.scene.getScene('Door').screenOf('back'));
  await page.waitForTimeout(500);
  await shot(page, 'help-4-other-way');
  await page.mouse.click(back.x, back.y);
  await waitFor(page, () => !globalThis.__piko.game.scene.isActive('Door') && globalThis.__piko.game.scene.getScene('Map').round.phase === 'map', 'back on the map', 30000);
  const map = await page.evaluate((id) => {
    const m = globalThis.__piko.game.scene.getScene('Map');
    return { closed: !m.round.solved.has(id), hand: m.signs.some((s) => s.isHand), result: m.round.results.at(-1) };
  }, found.task);
  check(map.closed, 'the door stays closed');
  check(map.hand, 'the hand shows the other way');
  await shot(page, 'help-4-map');
  check(map.result.solved === false && map.result.maxHelp === 4, `the try is kept as not solved (${JSON.stringify(map.result)})`);
  await finish(page, errors);
}

// ---------- run ----------

const server = await preview({ preview: { port: 4179, strictPort: false }, logLevel: 'error' });
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
// The scenarios on the pages run side by side. The ones that play a round draw a lot, so they
// run one after another: side by side they slow each other down on a small test machine.
const groups = [{ startAndComeBack, turnThePhone, parentsTryTheGame }, { firstRoundOnTheMap }, { bigRoundOnTheMap }, { pikoHelpsAtTheDoor }, { pikoHelpsAfterAPause }, { anotherWay }, { plankBridge }, { numberBridge }, { seesawBridge }];
// `node e2e/play.mjs <name> ...` plays only the scenarios named.
const only = process.argv.slice(2);
let failed = 0;
let count = 0;
for (const group of groups) {
  const scenarios = Object.fromEntries(Object.entries(group).filter(([name]) => !only.length || only.includes(name)));
  await Promise.all(
    Object.entries(scenarios).map(async ([name, run]) => {
      const t0 = Date.now();
      count += 1;
      try {
        await run(browser, url);
        console.log(`ok    ${name} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
      } catch (e) {
        failed += 1;
        console.error(`FAIL  ${name}: ${e.message}`);
      }
    }),
  );
}
await browser.close();
await server.close();
console.log(`${count - failed} of ${count} scenarios passed in ${((Date.now() - started) / 1000).toFixed(1)} s`);
process.exit(failed ? 1 : 0);
