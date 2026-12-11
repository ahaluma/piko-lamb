import { createRng } from './random.js';
import { levelOf } from './learner.js';
import { taskTypesFor } from './tasks.js';
import { openSkills } from './skills.js';
import { placeForSlot } from './places.js';

/** River under every bridge, in grid units (the map view draws it with the same size). */
export const RIVER = { half: 1.7, width: 0.75 };

/**
 * Builds a mission (plain, serialisable data) from a mission template, the regions, the
 * learner model and the available task types. The path network is generated, not drawn by
 * hand:
 *
 * - **Size grows with the child.** The template's `growth` table says, by finished rounds,
 *   which segments a round is made of: a `station` (a guard on the way) or a `choice` (a
 *   short, hard route and a long, easy detour). A child who needed a lot of help recently
 *   gets one step smaller.
 * - **Short is hard, long is easy.** At a choice the short route has a task at the child's
 *   level and fewer places; the detour has an easier task (difficultyOffset from the
 *   template) and at least two places more. `validateMission` checks this rule.
 * - **Only open skills.** A task trains a skill the child can meet now: its prerequisites are
 *   at level 2 and the child is old enough (see skills.js). `age` is optional.
 * - **Every round looks new:** segment order, sides, distances and task kinds are random
 *   (seeded), and the result is checked so that paths, rivers and places don't overlap.
 */
export function generateMission({ template, regions, learner, taskTypes, skills, seed, age }) {
  const rng = createRng(seed);
  const regionId = rng.pick(template.regions);
  const region = regions[regionId];
  const stage = pickStage(template, learner, age);
  const plan = rng.pick(stage.options);

  for (let attempt = 0; attempt < 60; attempt++) {
    const mission = build({ plan, template, region, regionId, learner, taskTypes, skills, rng, seed, age });
    mission.stage = stage.minMissions;
    if (validateMission(mission).length === 0) return mission;
  }
  // Extremely unlikely: fall back to the smallest round, which always fits.
  const small = build({ plan: ['station'], template, region, regionId, learner, taskTypes, skills, rng, seed, age });
  small.stage = 0;
  return small;
}

/**
 * The newest unlocked growth stage, one smaller when the child struggled recently.
 * Older children start bigger: `template.startByAge` maps an age to the number of obstacles
 * (stations or choices) a round has at least, e.g. { "5": 2, "6": 3 }; younger children start
 * with one. From there the round grows with the finished rounds as usual.
 */
export function pickStage(template, learner, age) {
  const stages = [...template.growth].sort((a, b) => a.minMissions - b.minMissions);
  let i = stages.filter((s) => s.minMissions <= learner.missionsCompleted).length - 1;
  const atLeast = startSize(template, age);
  const first = stages.findIndex((s) => s.options.every((o) => o.length >= atLeast));
  if (first > i) i = first;
  const recent = learner.history.slice(-3);
  const struggled = recent.length >= 2 && recent.filter((r) => !r.solved || r.maxHelp >= 2).length >= 2;
  if (struggled) i -= 1;
  return stages[Math.max(0, i)];
}

/** How many obstacles a round has at least for a child of this age (1 when the age is unknown). */
export function startSize(template, age) {
  if (age == null) return 1;
  let size = 1;
  for (const [from, n] of Object.entries(template.startByAge ?? {})) if (age >= Number(from)) size = Math.max(size, n);
  return size;
}

function build({ plan, template, region, regionId, learner, taskTypes, skills, rng, seed, age }) {
  const nodes = [];
  const edges = [];
  const tasks = {};
  const choices = [];
  const offsets = template.difficulty ?? { hard: 0, easy: -1 };
  let count = 0;
  const id = (prefix) => `${prefix}${++count}`;

  const addNode = (type, x, y, extra = {}) => {
    const prefix = { station: 's', source: 'src', crossing: 'c', junction: 'n' }[type];
    const n = { id: prefix ? id(prefix) : type, type, x, y, ...extra };
    nodes.push(n);
    return n;
  };
  const open = openSkills(skills, learner, age);
  const playable = (list, place) => list.filter((s) => taskTypesFor(taskTypes, s, place).length);
  // Open skills first; if none fits this place, any skill with a task type there.
  const skillsFor = (place) => {
    const fit = playable(open, place);
    return fit.length ? fit : playable(Object.keys(skills), place);
  };
  const makeTask = (place, at, difficultyOffset) => {
    const skill = rng.pick(skillsFor(place));
    const type = rng.pick(taskTypesFor(taskTypes, skill, place));
    const maxLevel = skills[skill]?.maxLevel ?? 3;
    const difficulty = clamp(levelOf(learner, skill) + difficultyOffset, 1, maxLevel);
    const taskId = `t-${at}`;
    tasks[taskId] = { id: taskId, type: type.id, place: placeForSlot(place).id, skill, difficulty, at, params: type.generate({ difficulty, rng, region }) };
    return taskId;
  };
  // Gates: the way on from a station opens when its task is solved.
  const addEdge = (from, to, type = 'path', gate = null) => {
    const e = { id: `e${edges.length + 1}`, from: from.id, to: to.id, type, length: Math.hypot(from.x - to.x, from.y - to.y), requires: [] };
    if (gate) e.requires.push(gate.taskId);
    edges.push(e);
    return e;
  };
  const addStation = (x, y, difficultyOffset, sourceSide) => {
    const s = addNode('station', x, y, { guard: rng.pick(region.guards).id });
    s.taskId = makeTask('station', s.id, difficultyOffset);
    const src = addNode('source', x + rng.range(-0.8, 0.8), y + sourceSide * rng.range(2, 2.4), { belongsTo: s.id });
    addEdge(s, src);
    return s;
  };

  let cur = addNode('start', 0, 0);
  let gate = null; // a station whose task must be solved before going on
  let lastSide = rng.next() < 0.5 ? -1 : 1;

  for (const seg of plan) {
    if (seg === 'station') {
      const s = addStation(cur.x + rng.range(2.4, 2.9), cur.y + rng.range(-0.4, 0.4), offsets.hard, lastSide);
      addEdge(cur, s, 'path', gate);
      cur = s;
      gate = s;
      continue;
    }

    // ----- choice: crossing, short hard route, long easy detour, join -----
    const c = addNode('crossing', cur.x + rng.range(2, 2.6), cur.y + rng.range(-0.4, 0.4));
    addEdge(cur, c, 'path', gate);
    gate = null;
    const side = -lastSide;
    lastSide = side;
    const span = rng.range(3.4, 3.9);
    const j = addNode('junction', c.x + span, c.y + rng.range(-0.4, 0.4));

    // Short route: a bridge, or a station right on the way.
    const kinds = [];
    if (skillsFor('bridge').length) kinds.push('bridge');
    if (skillsFor('station').length) kinds.push('station');
    const kind = rng.pick(kinds);
    const short = { nodes: [c.id], taskId: null };
    if (kind === 'bridge') {
      const e = addEdge(c, j, 'bridge');
      e.taskId = makeTask('bridge', e.id, offsets.hard);
      e.requires.push(e.taskId);
      short.taskId = e.taskId;
    } else {
      const h = addStation((c.x + j.x) / 2, (c.y + j.y) / 2 + rng.range(-0.3, 0.3), offsets.hard, -side);
      addEdge(c, h);
      addEdge(h, j, 'path', h);
      short.nodes.push(h.id);
      short.taskId = h.taskId;
    }
    short.nodes.push(j.id);

    // Detour: out to one side, along, and back (so it stays clear of the river), with at
    // least two places more than the short route.
    const inner = short.nodes.length - 2 + 2 + (plan.length > 2 ? 0 : rng.int(0, 1));
    const depth = side * rng.range(2.8, 3.3);
    const easyAt = Math.floor((inner - 1) / 2) + rng.int(0, inner % 2 === 0 ? 1 : 0);
    const detour = { nodes: [c.id], taskId: null };
    let prev = c;
    let prevGate = null;
    for (let k = 0; k < inner; k++) {
      const t = inner === 1 ? 0.5 : 0.04 + (0.92 * k) / (inner - 1);
      const x = c.x + (j.x - c.x) * t + rng.range(-0.15, 0.15);
      const y = c.y + (j.y - c.y) * t + depth + rng.range(-0.2, 0.2);
      const n = k === easyAt ? addStation(x, y, offsets.easy, side) : addNode('junction', x, y);
      addEdge(prev, n, 'path', prevGate);
      prevGate = k === easyAt ? n : null;
      if (k === easyAt) detour.taskId = n.taskId;
      detour.nodes.push(n.id);
      prev = n;
    }
    addEdge(prev, j, 'path', prevGate);
    detour.nodes.push(j.id);
    choices.push({ crossing: c.id, join: j.id, short, detour });
    cur = j;
  }

  const goal = addNode('goal', cur.x + rng.range(2, 2.6), cur.y + rng.range(-0.5, 0.5));
  addEdge(cur, goal, 'path', gate);

  return {
    templateId: template.id,
    seed,
    regionId,
    start: 'start',
    goal: 'goal',
    nodes,
    edges,
    tasks,
    choices,
    state: { pikoAt: 'start', solved: [], progress: {} },
  };
}

// ---------- checks ----------

/**
 * Returns a list of problems (empty when the mission is fine):
 * - at every choice the short route has fewer places than the detour, is shorter, and its
 *   task is at least as hard as the detour's,
 * - places keep their distance, paths don't cross, rivers only cross their own bridge.
 */
export function validateMission(m) {
  const problems = [];
  const byId = Object.fromEntries(m.nodes.map((n) => [n.id, n]));
  const routeLength = (ids) => ids.slice(1).reduce((sum, id, i) => sum + dist(byId[ids[i]], byId[id]), 0);

  for (const ch of m.choices ?? []) {
    if (ch.short.nodes.length >= ch.detour.nodes.length) problems.push(`choice ${ch.crossing}: short route has not fewer places`);
    if (routeLength(ch.short.nodes) >= routeLength(ch.detour.nodes)) problems.push(`choice ${ch.crossing}: short route is not shorter`);
    if (m.tasks[ch.short.taskId].difficulty < m.tasks[ch.detour.taskId].difficulty) problems.push(`choice ${ch.crossing}: detour is harder`);
  }

  for (let i = 0; i < m.nodes.length; i++)
    for (let k = i + 1; k < m.nodes.length; k++)
      if (dist(m.nodes[i], m.nodes[k]) < 1.3) problems.push(`places ${m.nodes[i].id} and ${m.nodes[k].id} too close`);

  const seg = (e) => [byId[e.from], byId[e.to]];
  for (let i = 0; i < m.edges.length; i++) {
    for (let k = i + 1; k < m.edges.length; k++) {
      const a = m.edges[i];
      const b = m.edges[k];
      const shared = [a.from, a.to].some((x) => x === b.from || x === b.to);
      if (!shared && segmentsCross(...seg(a), ...seg(b))) problems.push(`paths ${a.id} and ${b.id} cross`);
    }
    // No place sits on a path it doesn't belong to.
    for (const n of m.nodes) {
      const e = m.edges[i];
      if (n.id !== e.from && n.id !== e.to && pointSegDist(n, ...seg(e)) < 0.7) problems.push(`place ${n.id} on path ${e.id}`);
    }
  }

  for (const bridge of m.edges.filter((e) => e.type === 'bridge')) {
    const [a, b] = seg(bridge);
    const inRiver = (p) => {
      const len = dist(a, b);
      const dx = (b.x - a.x) / len;
      const dy = (b.y - a.y) / len;
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const along = Math.abs((p.x - mx) * dx + (p.y - my) * dy);
      const across = Math.abs(-(p.x - mx) * dy + (p.y - my) * dx);
      return along < RIVER.width + 0.35 && across < RIVER.half + 0.45;
    };
    for (const e of m.edges) {
      if (e === bridge) continue;
      const [p, q] = seg(e);
      for (let t = 0; t <= 1; t += 0.05) {
        if (inRiver({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t })) {
          problems.push(`river of ${bridge.id} crosses ${e.id}`);
          break;
        }
      }
    }
    for (const n of m.nodes) if (inRiver(n)) problems.push(`place ${n.id} in river of ${bridge.id}`);
  }
  return problems;
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function pointSegDist(p, a, b) {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / (vx * vx + vy * vy)));
  return Math.hypot(p.x - (a.x + vx * t), p.y - (a.y + vy * t));
}

function segmentsCross(p1, p2, p3, p4) {
  const d = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const d1 = d(p3, p4, p1);
  const d2 = d(p3, p4, p2);
  const d3 = d(p1, p2, p3);
  const d4 = d(p1, p2, p4);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
