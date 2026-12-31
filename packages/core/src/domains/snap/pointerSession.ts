import type { View } from '@weasel-js/geom';
import type { SnapBegin, SnapSession } from 'interactions/actions/depTypes/snapDep';
import { sourcesForRequest } from './gather';
import { createSnapOutcomeStore, type SnapOutcomeStore } from './outcomeStore';
import { resizeSubject } from './resizeBox';
import { createSession2d, DEFAULT_SNAP_PX } from './session2d';
import type { SnapSource } from './types';

/** Options for {@link createPointerSnapSession}. */
export interface PointerSnapOptions {
  /** The sources the host asks, before the request's own `omit` and `sources`. */
  sources: readonly SnapSource[];
  /** The camera the reach is measured through, read each frame; null measures in world units. */
  view(): View | null;
  /** The reach of a source that sets none, in screen px. Default `DEFAULT_SNAP_PX`. */
  reachPx?: number;
  /** Where the session writes its marks. Default: a store of its own. */
  store?: SnapOutcomeStore;
}

/**
 * One gesture's snapping for a host with no scene, such as a bare camera: a `point` gesture's pointer lands on what
 * the sources offer within reach, and every gesture is held to its input subspace as a canvas's are. The request's
 * `omit`, `sources`, `constrain` and `plane` apply as they do on a canvas. Throws if two of the sources it asks share
 * an id.
 */
export function createPointerSnapSession(req: SnapBegin, opts: PointerSnapOptions): SnapSession {
  return createSession2d({
    req,
    sources: sourcesForRequest(opts.sources, req),
    probes: req.gesture === 'point' ? [{ id: 'pointer', at: req.press, role: 'pointer' }] : [],
    resize: req.gesture === 'resize' && req.handle && req.box ? resizeSubject(req.box, req.handle) : null,
    view: opts.view,
    reachPx: opts.reachPx ?? DEFAULT_SNAP_PX,
    store: opts.store ?? createSnapOutcomeStore(),
  });
}
