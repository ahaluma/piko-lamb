import { GateView } from './gate/view.js';
import { BridgeView } from './bridge/view.js';
import { gateMarker } from './gate/marker.js';
import { bridgeMarker } from './bridge/marker.js';

/**
 * Views of the place templates (the data is in src/data/places, see src/core/places.js).
 * Each place brings its scene view and its map marker; the map and the scene only look them up
 * by the task's `place`.
 */
export const PLACE_VIEWS = { gate: GateView, bridge: BridgeView };

/** Map markers: (scene, { node | edge, pos(id), onTap() }) => { open(animate) }. */
export const PLACE_MARKERS = { gate: gateMarker, bridge: bridgeMarker };
