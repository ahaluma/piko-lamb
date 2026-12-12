/**
 * Play-through tests in a real (headless) browser: they play the built game the way a child
 * does, by tapping and dragging, and catch bugs in the flow that unit tests can't see
 * (a frozen map, a bridge that doesn't open, speech that goes on behind the turn picture).
 *
 *   npm run build && npm run test:e2e
 *
 * The scenarios run side by side (at most 3 at a time), each in its own browser tab. Speech is replaced by a fast
 * fake that also notices lines spoken over each other. Chrome is taken from CHROME_PATH or the
 * usual places (GitHub's Ubuntu runners have Google Chrome installed).
 */
import { existsSync, readFileSync } from 'node:fs';
import { preview, createServer } from 'vite';
import { chromium } from 'playwright-core';

const started = Date.now();
const CHROME = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/opt/pw-browsers/chromium'].find(
  (p) => p && existsSync(p),
);
if (!CHROME) throw new Error('No Chrome found: set CHROME_PATH');
if (!existsSync('dist/index.html')) throw new Error('Build first: npm run build');

// ---------- test missions, made by the game's own generator ----------

async function makeMissions() {
  const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
  try {
    const load = (p) => vite.ssrLoadModule(p);
    const [{ generateMission }, { createLearner }, { createRng }, cc, pb, bb, template, skills, meadow, forest] = await Promise.all([
      load('/src/core/generator.js'),
      load('/src/core/learner.js'),
      load('/src/core/random.js'),
      load('/src/tasks/count-collect/logic.js'),
      load('/src/tasks/pattern-row/logic.js'),
      load('/src/tasks/balance/logic.js'),
      load('/src/data/missions/piko-lost.json'),
      load('/src/data/skills.json'),
      load('/src/data/regions/meadow.json'),
      load('/src/data/regions/forest.json'),
    ]);
    const regions = { meadow: meadow.default, forest: forest.default };
    // A first round: one gate with a counting task, at least two items (one too few must be possible).
    let gateMission = null;
    for (let seed = 1; !gateMission; seed++) {
      const m = generateMission({ template: template.default, regions, learner: createLearner(skills.default), taskTypes: [cc.countCollect], skills: skills.default, seed, age: 4 });
      if (Object.values(m.tasks)[0].params.count >= 2) gateMission = m;
    }
    const learner = createLearner(skills.default);
    learner.missionsCompleted = 2;
    learner.skills.count.level = 2;
    for (let seed = 0; seed < 500; seed++) {
      const m = generateMission({ template: template.default, regions, learner, taskTypes: [cc.countCollect, pb.patternRow], skills: skills.default, seed });
      const tasks = Object.values(m.tasks);
      const onBridge = new Set(m.edges.filter((e) => e.taskId).map((e) => e.taskId));
      if (!onBridge.size || tasks.length > 3) continue;
      // The bridge gets the seesaw, level 2 (any task can be played at any place); gates count.
      const region = regions[m.regionId] ?? regions.meadow;
      for (const t of tasks) {
        const type = onBridge.has(t.id) ? bb.balance : cc.countCollect;
        Object.assign(t, { type: type.id, skill: type.skills[0], difficulty: 2 });
        t.params = type.generate({ difficulty: 2, rng: createRng(seed + 7), region });
      }
      return { gateMission, bridgeMission: m };
    }
    throw new Error('no mission with a bridge');
  } finally {
    await vite.close();
  }
}

// ---------- page helpers ----------

// Age 4: a first round has one obstacle (older children start bigger, see startByAge).
const PROFILE = { id: 'x', name: 'Mia', age: 4, gender: 'girl', avatar: { type: 'animal', id: 'fox' }, countsTo: 5, dailyMinutes: 60, lang: 'de', createdAt: 1 };

async function openGame(browser, url, { viewport = { width: 1280, height: 720 }, mission = null, phone = false } = {}) {
  const page = await browser.newPage({ viewport, ...(phone ? { hasTouch: true, isMobile: true } : {}) });
  page.__phone = phone;
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.__errors = errors;
  await page.addInitScript(() => {
    window.__said = [];
    window.__errs = [];
    window.addEventListener('unhandledrejection', (e) => window.__errs.push(`rejection: ${e.reason?.stack ?? e.reason}`));
    window.addEventListener('error', (e) => window.__errs.push(`error: ${e.error?.stack ?? e.message}`));
    window.__overlap = [];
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
    speechSynthesis.cancel = () => {};
  });
  await page.goto(url);
  await page.evaluate(
    ({ profile, mission }) => {
      localStorage.clear();
      localStorage.setItem('piko.profiles', JSON.stringify([profile]));
      if (mission) {
        localStorage.setItem('piko.learner.x', JSON.stringify({ version: 1, missionsCompleted: 2, skills: {}, history: [] }));
      }
    },
    { profile: PROFILE, mission },
  );
  await page.reload();
  if (mission) await page.evaluate((m) => (globalThis.__pikoNextMission = m), mission);
  await startRound(page);
  return { page, errors };
}

async function startRound(page) {
  // On a phone the round starts with a tap, as a child does it.
  if (page.__phone) await page.tap('.player');
  else await page.click('.player');
  await waitFor(page, () => !!globalThis.__piko?.game?.scene?.getScene('Mission')?.hero?.active, 'map is shown');
  await page.waitForTimeout(500);
}

async function waitFor(page, fn, what, timeout = 45000, arg) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (await page.evaluate(fn, arg)) return;
    await page.waitForTimeout(200);
  }
  // What the game was doing, so a failure in CI can be understood from the log.
  const state = await page
    .evaluate(() => {
      const g = globalThis.__piko?.game;
      const m = g?.scene.getScene('Mission');
      const e = g?.scene.getScene('Encounter');
      const c = m?.cameras.main;
      return JSON.stringify({
        at: m?.pikoAt,
        target: m?.target,
        walking: m?.walking,
        inEncounter: m?.inEncounter,
        finished: m?.finished,
        scenes: g?.scene.getScenes(true).map((x) => x.scene.key),
        enc: e ? [e.sys.settings.status, e.ready, e.stage, e.closed, Math.round(e.hero?.x ?? -1), Math.round(e.time.now), globalThis.__piko.encounterStarts] : null,
        speech: [globalThis.speechSynthesis?.speaking, window.__said?.slice(-3)],
        errs: window.__errs,
        fade: c ? [c.fadeEffect.isRunning, c.fadeEffect.isComplete, c.fadeEffect.direction] : null,
        canvas: g ? [g.canvas.width, g.canvas.height, g.scale.displaySize.width] : null,
        paused: g?.isPaused,
        body: document.body.className,
      });
    })
    .catch((err) => `no state: ${err.message}`);
  const errors = page.__errors?.length ? ` errors: ${page.__errors.join(' / ')}` : '';
  throw new Error(`timed out: ${what} | ${state}${errors}`);
}

const mission = (page, fn, arg) => page.evaluate(([src, a]) => new Function('m', 'a', `return (${src})(m, a)`)(globalThis.__piko.game.scene.getScene('Mission'), a), [fn.toString(), arg]);
const encounter = (page) => page.evaluate(() => {
  const e = globalThis.__piko.game.scene.getScene('Encounter');
  return e?.sys.isActive() && e.ready ? e.d.task.type : null;
});

/** A real tap on a place on the map (world coordinates through the map camera). */
async function tapMap(page, world) {
  const p = await mission(page, (m, w) => {
    const cam = m.cameras.main;
    const r = globalThis.__piko.game.canvas.getBoundingClientRect();
    const k = r.width / globalThis.__piko.game.scale.width;
    return { x: r.left + (w.x - cam.worldView.x) * cam.zoom * k, y: r.top + (w.y - cam.worldView.y) * cam.zoom * k };
  }, world);
  await page.mouse.click(p.x, p.y);
}

/** A real drag in the scene view (screen coordinates of the game). */
async function drag(page, from, to) {
  const k = await page.evaluate(() => globalThis.__piko.game.canvas.getBoundingClientRect().width / globalThis.__piko.game.scale.width);
  await page.mouse.move(from.x * k, from.y * k);
  await page.mouse.down();
  for (let i = 1; i <= 6; i++) await page.mouse.move((from.x + ((to.x - from.x) * i) / 6) * k, (from.y + ((to.y - from.y) * i) / 6) * k);
  await page.mouse.up();
  await page.waitForTimeout(500);
}

/** A real tap in the scene view (screen coordinates of the game). */
async function tapScene(page, at) {
  const k = await page.evaluate(() => globalThis.__piko.game.canvas.getBoundingClientRect().width / globalThis.__piko.game.scale.width);
  await page.mouse.click(at.x * k, at.y * k);
}

function check(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function finish(page, errors) {
  const overlap = await page.evaluate(() => window.__overlap);
  check(!overlap.length, `speech overlapped: ${overlap.join(' / ')}`);
  check(!errors.length, `page errors: ${errors.join(' / ')}`);
  await page.close();
}

// ---------- scenarios ----------

/** A first round to the end, the next button, and a second round that still reacts. */
async function roundAndReplay(browser, url, gateMission) {
  const { page, errors } = await openGame(browser, url, { mission: gateMission });
  const gate = await mission(page, (m) => m.pos(m.mission.nodes.find((n) => n.taskId).id));
  await tapMap(page, { x: gate.x, y: gate.y - 20 });
  await waitFor(page, () => !!globalThis.__piko.game.scene.getScene('Encounter')?.ready, 'the gate opens its scene');
  const view = (fn) => page.evaluate(new Function(`const v = globalThis.__piko.game.scene.getScene('Encounter').view; return (${fn})(v);`));
  const info = await view((v) => ({ n: v.params.count, take: v.animal.takePoint(), tree: { x: v.treePos.x, y: v.treePos.y - 150 }, animal: { x: v.animal.x, y: v.animal.y - 140 } }));
  // The tree stands apart: the child taps it to walk there, picks, and taps the animal to walk back.
  const walkTo = async (where) => {
    await tapScene(page, info[where]);
    await waitFor(page, new Function(`return globalThis.__piko.game.scene.getScene('Encounter').view.at === '${where}'`), `the child walks to the ${where}`);
  };
  const pick = async () => {
    const it = await view((v) => { const i = v.items.find((x) => x.where === 'tree'); return { x: i.obj.x, y: i.obj.y }; });
    await drag(page, it, await view((v) => ({ ...v.bagPos })));
  };
  const handOver = async () => {
    await drag(page, await view((v) => ({ ...v.bagPos })), info.take);
    await waitFor(page, () => !globalThis.__piko.game.scene.getScene('Encounter').view.busy, 'the animal has looked into the basket', 20000);
  };
  check((await view((v) => v.at)) === 'animal', 'the child starts at the animal');
  // Nobody counts along or shows the way at the start.
  const startSaid = await page.evaluate(() => window.__said.slice());
  check(startSaid.some((s) => /Hunger|knurrt/.test(s)), 'the animal says it is hungry');
  // Picking is not possible from the animal: the tree is too far.
  await pick();
  check((await view((v) => v.inBag().length)) === 0, 'no picking from afar');
  // One too few: drag the basket to the tree (the child walks there with it), pick n - 1 into
  // the basket, back to the animal, hand it over.
  await drag(page, await view((v) => ({ ...v.bagPos })), info.tree);
  await waitFor(page, () => globalThis.__piko.game.scene.getScene('Encounter').view.at === 'tree', 'dragging the basket to the tree walks there');
  for (let i = 0; i < info.n - 1; i++) await pick();
  const afterPick = await page.evaluate(() => window.__said.length);
  check(afterPick === startSaid.length, 'nobody counts along while the child picks');
  await walkTo('animal');
  await handOver();
  check((await view((v) => v.mistakes)) === 1, 'one too few counts as a mistake');
  check(!(await view((v) => v.solved)), 'the animal does not take too few');
  check((await page.evaluate(() => window.__said)).some((s) => /zu wenig/i.test(s)), 'the animal says it is too few');
  // Back to the tree for the last one; with the right amount the animal eats and the gate opens.
  await page.waitForTimeout(800);
  await walkTo('tree');
  await pick();
  // Straight from the tree: the basket dragged onto the animal walks there and hands it over.
  await handOver();
  await waitFor(page, () => globalThis.__piko.game.scene.getScene('Mission').finished, 'the round ends at the parents', 60000);
  // The map stays; a big "next" button starts a new round.
  await waitFor(page, () => !!globalThis.__piko.game.scene.getScene('Hud').next?.active, 'the next button shows', 45000);
  check(await page.evaluate(() => document.body.classList.contains('mode-game')), 'the game stays after the round');
  const said = await page.evaluate(() => window.__said);
  const de = JSON.parse(readFileSync(new URL('../src/data/lang/de.json', import.meta.url), 'utf8'));
  check(said.some((s) => /Bring mir|Ich möchte|mache ich das Tor auf/.test(s)), 'the animal says what it wants');
  check(said.some((s) => de['count.thanks'].includes(s.trim())), 'the fed animal says thank you');
  const btn = await page.evaluate(() => {
    const b = globalThis.__piko.game.scene.getScene('Hud').next;
    const k = globalThis.__piko.game.canvas.getBoundingClientRect().width / globalThis.__piko.game.scale.width;
    return { x: b.x * k, y: b.y * k };
  });
  await page.waitForTimeout(500);
  await page.mouse.click(btn.x, btn.y);
  await waitFor(page, () => {
    const m = globalThis.__piko.game.scene.getScene('Mission');
    return !m.finished && m.pikoAt === 'start' && !m.mission.state.solved.length && m.hero?.active;
  }, 'a new round starts', 5000);
  await page.waitForTimeout(800);
  // Second round: the map must react to a tap (it froze once).
  const next = await mission(page, (m) => m.pos(m.mission.nodes.find((n) => n.taskId).id));
  await tapMap(page, { x: next.x, y: next.y - 20 });
  await waitFor(page, () => {
    const m = globalThis.__piko.game.scene.getScene('Mission');
    return m.walking || m.inEncounter;
  }, 'the second round reacts to a tap', 5000);
  await finish(page, errors);
}

/** A broken bridge opens from the near bank; once solved, the map shows both on the far bank. */
async function bridgeFromNearSide(browser, url, bridgeMission) {
  const { page, errors } = await openGame(browser, url, { mission: bridgeMission });
  const ends = await mission(page, (m) => {
    const e = m.mission.edges.find((x) => x.taskId);
    const steps = (id) => {
      const p = m.graph.findPath(m.pikoAt, id, { solved: m.solved });
      return p && m.graph.walkable(p, m.solved).walk.length === p.length ? p.length : 99;
    };
    const near = steps(e.from) <= steps(e.to) ? e.from : e.to;
    return { near, far: near === e.from ? e.to : e.from, pos: m.pos(near) };
  });
  await tapMap(page, { x: ends.pos.x, y: ends.pos.y - 20 });
  await waitFor(page, () => !!globalThis.__piko.game.scene.getScene('Encounter')?.ready, 'the bridge opens from the near bank');
  check((await encounter(page)) === 'balance', 'the seesaw is shown at the bridge');
  check(await page.evaluate(() => globalThis.__piko.game.scene.getScene('Encounter').place.def.id === 'bridge'), 'the place is a bridge');
  const s = await page.evaluate(() => {
    const v = globalThis.__piko.game.scene.getScene('Encounter').view;
    return { far: v.params.far, basket: v.nearBasketWorld() };
  });
  for (const [id, n] of Object.entries(s.far)) {
    for (let i = 0; i < n; i++) {
      const p = await page.evaluate((id) => {
        const e = globalThis.__piko.game.scene.getScene('Encounter').view.pile.find((q) => !q.inBasket && q.id === id);
        return { x: e.home.x, y: e.home.y };
      }, id);
      await drag(page, p, s.basket);
    }
  }
  // Back on the map they are already on the far bank (they crossed in the scene), not in front of the bridge.
  await waitFor(page, () => {
    const m = globalThis.__piko.game.scene.getScene('Mission');
    return !m.inEncounter && m.solved.size > 0;
  }, 'back on the map', 45000);
  const on = await mission(page, (m, near) => {
    const p = m.pos(near);
    return { at: m.pikoAt, away: Math.hypot(m.hero.x - p.x, m.hero.y - p.y) > 60 };
  }, ends.near);
  // On the far bank (or already walking on from there), never back in front of the bridge.
  check(on.at !== ends.near && on.away, `on the map both stand on the far bank (at ${on.at})`);
  await finish(page, errors);
}

/** A phone held upright in the middle of a game: the game and its speech wait. */
async function uprightPhonePauses(browser, url) {
  const { page, errors } = await openGame(browser, url, { viewport: { width: 844, height: 390 }, phone: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await waitFor(page, () => globalThis.__piko.game.isPaused, 'the game pauses when held upright', 3000);
  check((await page.evaluate(() => getComputedStyle(document.getElementById('rotate')).display)) === 'flex', 'the turn picture shows');
  const before = await page.evaluate(() => window.__said.length);
  await page.waitForTimeout(2500);
  check((await page.evaluate(() => window.__said.length)) === before, 'nothing is said while the picture shows');
  await page.setViewportSize({ width: 844, height: 390 });
  await waitFor(page, () => !globalThis.__piko.game.isPaused, 'the game goes on in landscape', 3000);
  await finish(page, errors);
}

/**
 * On a phone: leave in the middle of a task, then start again. The round is not kept (a new map
 * from the start), and the map shows instead of an empty green screen.
 */
async function phoneStopAndStartAgain(browser, url) {
  const { page, errors } = await openGame(browser, url, { viewport: { width: 915, height: 412 }, phone: true });
  await mission(page, (m) => m.onPlaceTap(m.mission.nodes.find((n) => n.taskId).id));
  await waitFor(page, () => !!globalThis.__piko.game.scene.getScene('Encounter')?.ready, 'the task opens');
  await mission(page, (m) => m.goHome());
  await waitFor(page, () => document.body.classList.contains('mode-page'), 'back on the start page', 5000);
  check((await page.evaluate(() => localStorage.getItem('piko.mission.x'))) === null, 'the stopped round is not saved');
  await startRound(page);
  await page.waitForTimeout(1500);
  const rect = await page.evaluate(() => {
    const r = globalThis.__piko.game.canvas.getBoundingClientRect();
    return [r.width, r.height];
  });
  check(rect[0] >= 900 && rect[1] >= 400, `the map fills the screen again (canvas ${rect.join(' x ')})`);
  check((await mission(page, (m) => m.pikoAt)) === 'start', 'the new round starts at the start');
  await finish(page, errors);
}

// ---------- run ----------

const { gateMission, bridgeMission } = await makeMissions();
const server = await preview({ preview: { port: 0, strictPort: false, open: false }, logLevel: 'error' });
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const scenarios = {
  'round to the end, then a second round': () => roundAndReplay(browser, url, gateMission),
  'bridge opens from the near bank, both cross': () => bridgeFromNearSide(browser, url, bridgeMission),
  'upright phone pauses the game': () => uprightPhonePauses(browser, url),
  'phone: stop early, start again': () => phoneStopAndStartAgain(browser, url),
};
// At most 3 scenarios at a time: the browser renders in software, and with more pages at once
// the game clock runs so slowly on a CI machine that scenes miss their time limits.
const PARALLEL = Number(process.env.E2E_PARALLEL) || 3;
const queue = Object.entries(scenarios);
const results = [];
async function worker() {
  while (queue.length) {
    const [name, run] = queue.shift();
    const t = Date.now();
    try {
      await run();
      results.push({ name, ok: true, s: (Date.now() - t) / 1000 });
    } catch (e) {
      results.push({ name, ok: false, s: (Date.now() - t) / 1000, error: e.message });
    }
  }
}
await Promise.all(Array.from({ length: PARALLEL }, worker));
await browser.close();
await server.close();
for (const r of results) console.log(`${r.ok ? '✓' : '✗'} ${r.name} (${r.s.toFixed(1)} s)${r.ok ? '' : `\n    ${r.error}`}`);
console.log(`${results.filter((r) => r.ok).length}/${results.length} passed in ${((Date.now() - started) / 1000).toFixed(1)} s`);
process.exit(results.every((r) => r.ok) ? 0 : 1);
