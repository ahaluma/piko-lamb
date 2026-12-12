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
 *   which segments a round is made of: a `station` (a gate on the way) or a `choice` (a
 *   short, hard route and a long, easy detour). A child who needed a lot of help recently
 *   gets one step smaller.
 * - **Size = tasks on the shortest way.** How complex a round is, is the least number of
 *   tasks the child must solve on the way to the goal (`minTasks`), not the number of paths.
 *   Each segment adds one task to that shortest way.
 * - **Short is a stretch, long is easy.** At a choice the short route has one task that is a
 *   little harder than the child's level, or a skill the child has not met yet; failing it is
 *   allowed, because the detour is there. The detour has more tasks (one more), each easier,
 *   and at least two places more. A station with no way around stays at the child's level.
 *   (Offsets from the template's `difficulty`.) So the routes differ
 *   in how many tasks they cost. `validateMission` checks this rule.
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
    mission.size = plan.length; // every segment adds one task to the shortest way
    if (validateMission(mission).length === 0) return mission;
  }
  // Extremely unlikely: fall back to the smallest round, which always fits.
  const small = build({ plan: ['station'], template, region, regionId, learner, taskTypes, skills, rng, seed, age });
  small.stage = 0;
  small.size = 1;
  return small;
}

/**
 * The newest unlocked growth stage, one smaller when the child struggled recently.
 * Older children start bigger: `template.startByAge` maps an age to the number of tasks on the shortest way
 * (each station or choice adds one) a round has at least, e.g. { "5": 2, "6": 3 }; younger children start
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

/** How many tasks the shortest way of a round has at least for a child of this age (1 when the age is unknown). */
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
  const offsets = { station: 0, stretch: 1, easy: -1, ...template.difficulty };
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
  const isNew = (skill) => (learner.skills[skill]?.attempts ?? 0) === 0 && levelOf(learner, skill) === 1;
  const record = (place, at, skill, difficulty, role) => {
    const type = rng.pick(taskTypesFor(taskTypes, skill, place));
    const taskId = `t-${at}`;
    tasks[taskId] = { id: taskId, type: type.id, place: placeForSlot(place).id, skill, difficulty, role, level: levelOf(learner, skill), fresh: isNew(skill), at, params: type.generate({ difficulty, rng, region, age }) };
    return taskId;
  };
  /**
   * role 'station': a gate with no way around, at the child's level.
   * role 'easy': a detour task, easier than the child's level, preferably a skill already played.
   * role 'stretch': the short route of a choice. A little harder than the child's level, or a
   *   skill the child has not met yet (at level 1). Failing it is allowed: the detour is there.
   */
  const makeTask = (place, at, role) => {
    const pool = skillsFor(place);
    if (role === 'stretch') {
      const options = [];
      for (const skill of pool) {
        const maxLevel = skills[skill]?.maxLevel ?? 3;
        const level = levelOf(learner, skill);
        if (isNew(skill)) options.push([skill, 1]);
        else if (level < maxLevel) options.push([skill, clamp(level + offsets.stretch, 1, maxLevel)]);
      }
      if (options.length) {
        const [skill, difficulty] = rng.pick(options);
        return record(place, at, skill, difficulty, 'stretch');
      }
      // Everything is at its top level: the top level it is.
    }
    const known = role === 'easy' ? pool.filter((sk) => !isNew(sk)) : [];
    const skill = rng.pick(known.length ? known : pool);
    const maxLevel = skills[skill]?.maxLevel ?? 3;
    const offset = role === 'easy' ? offsets.easy : offsets.station;
    return record(place, at, skill, clamp(levelOf(learner, skill) + offset, 1, maxLevel), role);
  };
  // Gates: the way on from a station opens when its task is solved.
  const addEdge = (from, to, type = 'path', gate = null) => {
    const e = { id: `e${edges.length + 1}`, from: from.id, to: to.id, type, length: Math.hypot(from.x - to.x, from.y - to.y), requires: [] };
    if (gate) e.requires.push(gate.taskId);
    edges.push(e);
    return e;
  };
  const addStation = (x, y, role, sourceSide) => {
    const s = addNode('station', x, y);
    s.taskId = makeTask('station', s.id, role);
    const src = addNode('source', x + rng.range(-0.8, 0.8), y + sourceSide * rng.range(2, 2.4), { belongsTo: s.id });
    addEdge(s, src);
    return s;
  };

  let cur = addNode('start', 0, 0);
  let gate = null; // a station whose task must be solved before going on
  let lastSide = rng.next() < 0.5 ? -1 : 1;

  for (const seg of plan) {
    if (seg === 'station') {
      const s = addStation(cur.x + rng.range(2.4, 2.9), cur.y + rng.range(-0.4, 0.4), 'station', lastSide);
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
      e.taskId = makeTask('bridge', e.id, 'stretch');
      e.requires.push(e.taskId);
      short.taskId = e.taskId;
    } else {
      const h = addStation((c.x + j.x) / 2, (c.y + j.y) / 2 + rng.range(-0.3, 0.3), 'stretch', -side);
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
    // The detour costs one task more than the short route: its first and last places are
    // stations with easier tasks.
    const easyAt = new Set([0, inner - 1]);
    const detour = { nodes: [c.id], taskIds: [] };
    let prev = c;
    let prevGate = null;
    for (let k = 0; k < inner; k++) {
      const t = inner === 1 ? 0.5 : 0.04 + (0.92 * k) / (inner - 1);
      const x = c.x + (j.x - c.x) * t + rng.range(-0.15, 0.15);
      const y = c.y + (j.y - c.y) * t + depth + rng.range(-0.2, 0.2);
      const easy = easyAt.has(k);
      const n = easy ? addStation(x, y, 'easy', side) : addNode('junction', x, y);
      addEdge(prev, n, 'path', prevGate);
      prevGate = easy ? n : null;
      if (easy) detour.taskIds.push(n.taskId);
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

  const mission = {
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
  mission.minTasks = minTasks(mission);
  return mission;
}

/**
 * The least number of tasks the child must solve to get from the start to the goal: the
 * round's real size. A task counts once, however many ways it locks.
 */
export function minTasks(m, from = m.start, to = m.goal) {
  // Dijkstra over (node), cost = tasks newly needed on the edge.
  const best = new Map([[from, { cost: 0, need: new Set() }]]);
  const queue = [from];
  while (queue.length) {
    queue.sort((a, b) => best.get(a).cost - best.get(b).cost);
    const id = queue.shift();
    const { need } = best.get(id);
    for (const e of m.edges) {
      if (e.from !== id && e.to !== id) continue;
      const next = e.from === id ? e.to : e.from;
      const more = new Set(need);
      for (const t of e.requires ?? []) more.add(t);
      if (!best.has(next) || more.size < best.get(next).cost) {
        best.set(next, { cost: more.size, need: more });
        queue.push(next);
      }
    }
  }
  return best.get(to)?.cost ?? Infinity;
}

// ---------- checks ----------

/**
 * Returns a list of problems (empty when the mission is fine):
 * - at every choice the short route has fewer places than the detour, is shorter, costs
 *   fewer tasks, its task is not below the child's level, and no detour task is above it,
 * - the round's size is the number of tasks on the shortest way (`minTasks`),
 * - places keep their distance, paths don't cross, rivers only cross their own bridge.
 */
export function validateMission(m) {
  const problems = [];
  const byId = Object.fromEntries(m.nodes.map((n) => [n.id, n]));
  const routeLength = (ids) => ids.slice(1).reduce((sum, id, i) => sum + dist(byId[ids[i]], byId[id]), 0);

  for (const ch of m.choices ?? []) {
    if (ch.short.nodes.length >= ch.detour.nodes.length) problems.push(`choice ${ch.crossing}: short route has not fewer places`);
    if (routeLength(ch.short.nodes) >= routeLength(ch.detour.nodes)) problems.push(`choice ${ch.crossing}: short route is not shorter`);
    if (ch.detour.taskIds.length <= 1) problems.push(`choice ${ch.crossing}: detour does not cost more tasks`);
    // Measured against the child, not across skills: the short task stretches (above the
    // child's level, a new skill, or the top level), each detour task is at most the level.
    const short = m.tasks[ch.short.taskId];
    if (short.level != null && short.difficulty < short.level) problems.push(`choice ${ch.crossing}: short route is easier than the child`);
    for (const t of ch.detour.taskIds)
      if (m.tasks[t].level != null ? m.tasks[t].difficulty > m.tasks[t].level : short.difficulty < m.tasks[t].difficulty)
        problems.push(`choice ${ch.crossing}: detour is harder`);
  }
  if (m.size != null && minTasks(m) !== m.size) problems.push(`round needs ${minTasks(m)} tasks, not ${m.size}`);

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
