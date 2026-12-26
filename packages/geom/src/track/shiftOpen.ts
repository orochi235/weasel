import type { Point } from '../paths/cubicMath';
import { continuationOf } from './continuation';
import type { TrackAtOptions, TrackContinuation, TrackCorner, TrackLift, TrackNearest, TrackShape, TrackStation } from './shape';
import { shiftReach, type ReachBase, type ReachLift, type ShiftReach } from './shiftReach';
import { nearestWithin } from './slice';

/** How a shifted track goes on past one end: straight along it, or held at it. */
export type Beyond = 'straight' | 'hold';

/**
 * A shifted track past its bounded stretch, in shifted distances from its start (its bounded stretch is 0..length):
 * the reach past each end, how it goes on past those, or one lap of it when it repeats, and the lifts met outside.
 */
export interface Extension {
  readonly ahead?: ShiftReach;
  readonly behind?: ShiftReach;
  readonly beyondStart: Beyond;
  readonly beyondEnd: Beyond;
  /** One lap of a track that repeats: its shifted length and the base fractions it spans. */
  readonly period?: { readonly length: number; readonly base: number };
  readonly lifts: readonly ReachLift[];
  /** The shifted track's continuation, given every lift along it in its own fractions. Undefined when closed. */
  continuation(all: readonly TrackLift[], length: number): TrackContinuation | undefined;
}

/** How the shifted track relates to its base's ends: closed round itself, a closed base parted at its seam (so it
 *  carries on straight), or carrying on as the base does. */
export type ExtensionMode = 'closed' | 'straight-ends' | 'continue';

/** The extension of a shifted track, built once on first use. */
export function lazyExtension(base: ReachBase, mode: ExtensionMode, length: number): () => Extension {
  let built: Extension | undefined;
  return () => (built ??= extensionOf(base, mode, length));
}

function extensionOf(base: ReachBase, mode: ExtensionMode, length: number): Extension {
  if (mode === 'closed') {
    return { beyondStart: 'straight', beyondEnd: 'straight', period: { length, base: 1 }, lifts: [], continuation: () => undefined };
  }
  const plain = (start: Beyond, end: Beyond): Extension => ({
    beyondStart: start,
    beyondEnd: end,
    lifts: [],
    continuation: (all) => stretchOrPlain(0, 1, start, end, all),
  });
  if (mode === 'straight-ends') return plain('straight', 'straight');
  const c = continuationOf(base.shape);
  if (c.kind === 'straight' || c.kind === 'hold') return plain(c.kind, c.kind);
  const corners = new Set<TrackLift | TrackCorner>(c.corners ?? []);
  const breaks = [...(c.lifts ?? []), ...(c.corners ?? [])];
  if (c.kind === 'periodic') {
    const P = c.period;
    const ahead = shiftReach(base, 1, Math.max(1, P), 1, length, breaks, corners);
    if (!ahead.held) {
      return {
        ahead,
        beyondStart: 'straight',
        beyondEnd: 'straight',
        period: { length: ahead.endD, base: Math.max(1, P) },
        lifts: ahead.lifts,
        continuation: (all, L) => ({ kind: 'periodic', period: ahead.endD / L, ...lapLifts(all, ahead.endD / L) }),
      };
    }
    // It folds somewhere round the lap: back from its start it goes over the lap before, to where that folds.
    const shifted = breaks.map((entry) => ({ ...entry, f: entry.f - P }));
    const shiftedCorners = new Set<TrackLift | TrackCorner>(shifted.filter((_, i) => corners.has(breaks[i]!)));
    const behind = shiftReach(base, 1 - P, 0, -1, 0, shifted, shiftedCorners);
    return withReaches(ahead, behind, 'hold', 'hold', length);
  }
  const ahead = c.to > 1 ? shiftReach(base, 1, c.to, 1, length, breaks, corners) : undefined;
  const behind = c.from < 0 ? shiftReach(base, c.from, 0, -1, 0, breaks, corners) : undefined;
  return withReaches(ahead, behind, behind?.held ? 'hold' : c.beyondStart, ahead?.held ? 'hold' : c.beyondEnd, length);
}

function withReaches(ahead: ShiftReach | undefined, behind: ShiftReach | undefined, start: Beyond, end: Beyond, length: number): Extension {
  return {
    ...(ahead ? { ahead } : {}),
    ...(behind ? { behind } : {}),
    beyondStart: start,
    beyondEnd: end,
    lifts: [...(behind?.lifts ?? []), ...(ahead?.lifts ?? [])],
    continuation: (all, L) => stretchOrPlain((behind?.endD ?? 0) / L, (ahead?.endD ?? length) / L, start, end, all),
  };
}

function stretchOrPlain(from: number, to: number, start: Beyond, end: Beyond, all: readonly TrackLift[]): TrackContinuation {
  if (from === 0 && to === 1 && start === end) return { kind: start };
  return { kind: 'stretch', from, to, beyondStart: start, beyondEnd: end, ...(all.length ? { lifts: all } : {}) };
}

/** `all`'s lifts folded into one lap, (0, period]. */
function lapLifts(all: readonly TrackLift[], period: number): { lifts?: TrackLift[] } {
  const lifts = all.map((lift) => ({ ...lift, f: lift.f - period * (Math.ceil(lift.f / period) - 1) })).sort((a, b) => a.f - b.f);
  return lifts.length ? { lifts } : {};
}

/** What an open `nearest` reads of a shifted track. */
export interface OpenTrack {
  readonly at: (f: number, options?: TrackAtOptions) => TrackStation;
  readonly lifts: readonly TrackLift[];
  readonly length: number;
  readonly extension: Extension;
}

/**
 * The open foot of `p` on a shifted track, searched over the shifted geometry itself: one lap about `about` for a track
 * that repeats, else the reach past each end and then straight on along an end that carries on straight. Its distance
 * is to that geometry; the caller measures to the bounded track.
 */
export function openNearest(track: OpenTrack, p: Point, about: number, bounded: TrackNearest): TrackNearest {
  const { at, length, extension: e } = track;
  const open: TrackShape = { kind: 'path', length, closed: false, lifts: [], at: (f, o) => at(f, { ...o, open: true }), nearest: () => bounded };
  if (e.period) {
    const lap = e.period.length / length;
    const lo = about - lap / 2;
    const hi = about + lap / 2;
    const lifts = track.lifts.flatMap((lift) => {
      const out: TrackLift[] = [];
      for (let k = Math.floor((lo - lift.f) / lap); lift.f + k * lap <= hi; k++) {
        const f = lift.f + k * lap;
        if (f > lo && f < hi) out.push({ ...lift, f });
      }
      return out;
    }).sort((a, b) => a.f - b.f);
    return nearestWithin({ ...open, lifts }, lo, hi, p);
  }
  const lo = (e.behind?.endD ?? 0) / length;
  const hi = (e.ahead?.endD ?? length) / length;
  let best = nearestWithin({ ...open, lifts: [...track.lifts].sort((a, b) => a.f - b.f) }, lo, hi, p);
  for (const [f, sign, beyond] of [[lo, -1, e.beyondStart], [hi, 1, e.beyondEnd]] as const) {
    if (beyond !== 'straight') continue;
    const { point, tangent } = at(f, { open: true, side: sign === 1 ? 'after' : 'before' });
    const t = sign * ((p.x - point.x) * tangent.x + (p.y - point.y) * tangent.y);
    if (!(t > 0)) continue;
    const distance = Math.hypot(p.x - point.x - sign * t * tangent.x, p.y - point.y - sign * t * tangent.y);
    if (distance < best.distance) best = { f: f + (sign * t) / length, distance };
  }
  return best;
}
