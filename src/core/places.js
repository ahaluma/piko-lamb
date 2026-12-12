import gate from '../data/places/gate.json';
import bridge from '../data/places/bridge.json';
import { hasKey } from './i18n.js';

/**
 * Place templates: the kinds of places on the map where a task is played. A place is the
 * situation around the task, a task (src/tasks) is the math inside it, and any task can be
 * played where its obstacle is. No helper stands at a place to explain: it explains itself (rule 1).
 *
 *   gate    the station, on a node: a hungry bear sits in a narrow pass and wants an exact
 *           amount of fruit (the obstacle is the task, rule 29; there is no gate, the id stays
 *           so saved rounds still load). Reward: the fed bear trots off, the pass is free.
 *   bridge  on a bridge edge: a river, a bridge with missing planks. Reward: the planks drop
 *           in, the bridge is whole, both walk over it.
 *
 * A place template is data (src/data/places/<id>.json) plus a scene view (src/places/<id>/):
 * {
 *   id: string,
 *   slot: 'station'|'bridge',      where in the graph it stands (a node or an edge)
 *   river: { x1, x2 }|null         a river in the scene, as parts of the screen width
 *   obstacle: 'animal'|'deck',      its one need, the task is played on it
 *   line?: string                  the one short line Piko says on arrival ("The bridge is broken.")
 * }
 * Piko says the task's question. A place can phrase a task line its own way: a key
 * `<place>.<key>` in the language files is said instead of `<key>` (none uses this yet).
 */
export const PLACES = { gate, bridge };

/** The place template that stands on a graph slot ('station' or 'bridge'). */
export function placeForSlot(slot) {
  const p = Object.values(PLACES).find((d) => d.slot === slot);
  if (!p) throw new Error(`No place for slot "${slot}"`);
  return p;
}

/** A line in the place's own words: `<place>.<key>` when the language has it, else `<key>`. Works on a key or { key, params }. */
export function placeLine(placeId, key) {
  if (typeof key !== 'string') return { ...key, key: placeLine(placeId, key.key) };
  const own = `${placeId}.${key}`;
  return hasKey(own) ? own : key;
}
