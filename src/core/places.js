import gate from '../data/places/gate.json';
import bridge from '../data/places/bridge.json';
import { hasKey } from './i18n.js';

/**
 * Place templates: the kinds of places on the map where a task is played. A place is the
 * situation around the task, a task (src/tasks) is the math inside it, and any task can be
 * played at any place:
 *
 *   gate    on a station node: a guard, a closed gate with a ticket box. Reward: the ticket,
 *           it goes into the box, the gate opens.
 *   bridge  on a bridge edge: a beaver, a river, a bridge with missing planks. Reward: the
 *           planks fly in, the bridge is whole, both walk over it.
 *
 * A place template is data (src/data/places/<id>.json) plus a scene view (src/places/<id>/):
 * {
 *   id: string,
 *   slot: 'station'|'bridge',      where in the graph it stands (a node or an edge)
 *   helper: 'guard'|'bridgeKeeper', the character who asks (see the region data)
 *   hello: key|null,               greeting when the child arrives
 *   thanks: key,                   the only line after the task is solved (rule 6)
 *   river: { x1, x2 }|null         a river in the scene, as parts of the screen width
 * }
 * A place can phrase any task line its own way: a key `<place>.<key>` in the language files
 * is said instead of `<key>` (the gate's guard asks "The ticket costs five apples" instead of
 * "I need five apples").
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
