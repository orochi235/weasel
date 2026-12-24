/**
 * A model of the pointer recognizer for its stateful property test: what it holds, and the events each sample
 * should dispatch. Test-only.
 */
import type { EventModifiers, InputEvent } from '../ui/inputEvent';
import { DRAG_THRESHOLD_PX } from '../ui/dragThreshold';
import type { Point } from './multiTouch';
import { DOUBLE_CLICK_MAX_MS, DOUBLE_CLICK_MAX_PX, LONG_PRESS_MS, TAP_THRESHOLD_PX } from './thresholds';

/** A run's thresholds (absent, the defaults) and how its sink answers. */
export interface Config {
  dragPx?: number;
  longPressMs?: number;
  doubleClickMs?: number;
  doubleClickPx?: number;
  tapPx?: number;
  /** Event kinds the sink answers `'handled'` to. */
  handles: readonly string[];
  /** Finger counts the sink reports a multitouch gesture in flight for. */
  inFlight: readonly number[];
  /** Whether samples carry a `timeStamp`. */
  stamped: boolean;
}

/** The world point a client point maps to in every run. */
export const toWorld = (x: number, y: number): Point => ({ x: x + 1000, y: y - 1000 });

type PointerType = 'mouse' | 'touch' | 'pen';

interface Pointer {
  type: PointerType;
  holdType?: 'touch' | 'pen';
  press: { clientX: number; clientY: number } & EventModifiers;
  pos: Point;
  pressedAt: number;
  /** The long-press time when it was pressed. */
  holdMs: number;
  buffered: boolean;
}

interface Episode {
  fingers: number; spent: boolean; joinedAt: Map<number, Point>; moved: boolean; startedAt: number;
  /** The first finger's `holdMs`. */
  maxHoldMs: number;
}

export interface Model {
  cfg: Config;
  t: number;
  /** When the latest stamped sample is read as happening, so stamps never run backward. */
  happened: number;
  held: Map<number, Pointer>;
  last: { t: number; clientX: number; clientY: number; pointerType: PointerType } | null;
  hold: { id: number; at: number } | null;
  episode: Episode | null;
}

/** The whole event the recognizer should dispatch, every field but the `target` no run gives it. */
export type Expected = InputEvent;

export function freshModel(cfg: Config): Model {
  return { cfg, t: 0, happened: 0, held: new Map(), last: null, hold: null, episode: null };
}

const limits = (m: Model) => ({
  dragPx: m.cfg.dragPx ?? DRAG_THRESHOLD_PX,
  longPressMs: m.cfg.longPressMs ?? LONG_PRESS_MS,
  maxMs: m.cfg.doubleClickMs ?? DOUBLE_CLICK_MAX_MS,
  maxPx: m.cfg.doubleClickPx ?? DOUBLE_CLICK_MAX_PX,
  tapPx: m.cfg.tapPx ?? TAP_THRESHOLD_PX,
});

const modsOf = (e: EventModifiers): EventModifiers => (
  { altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey }
);

/** When the recognizer reads a sample stamped `stamp` as having happened. */
const happenedAt = (m: Model, stamp: number | undefined): number => (
  stamp !== undefined && stamp > 0 && stamp <= m.t ? stamp : m.t
);

/** The next sample's stamp, `back` ms behind the clock but never before the last sample. Absent when the run is
 *  unstamped. */
export function stampFor(m: Model, back: number): number | undefined {
  if (!m.cfg.stamped) return undefined;
  const stamp = Math.max(m.happened, m.t - back);
  m.happened = happenedAt(m, stamp);
  return stamp;
}

const isTouch = (p: Pointer): boolean => p.type === 'touch';

const fingers = (m: Model): [number, Pointer][] => [...m.held].filter(([, p]) => isTouch(p));

const mean = (values: readonly number[]): number => values.reduce((sum, v) => sum + v, 0) / values.length;

/** The held fingers' geometry, worked out here rather than by the recognizer's own `multiTouchGeometry`. */
function geometry(m: Model) {
  const at = fingers(m).map(([, p]) => p.pos);
  const [a, b] = [at[0]!, at[1]!];
  return {
    centroid: { x: mean(at.map((p) => p.x)), y: mean(at.map((p) => p.y)) },
    spread: Math.hypot(b.x - a.x, b.y - a.y),
    angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI,
  };
}

function cancelHold(m: Model, id: number): void {
  if (m.hold?.id === id) m.hold = null;
}

export interface SampleIn extends EventModifiers { id: number; x: number; y: number; stamp: number | undefined }

/** Where and how `p` was pressed. */
const pressOf = ({ press: { clientX, clientY, ...mods } }: Pointer) => (
  { clientX, clientY, ...toWorld(clientX, clientY), ...mods }
);

/** The copy of a press a drag opens from; the one sent at once adds only its stage. */
const pointerDown = (id: number, p: Pointer) => (
  { kind: 'pointerdown' as const, pointerId: id, pointerType: p.type, ...pressOf(p) }
);

export function press(m: Model, s: SampleIn, pointerType: PointerType): Expected[] {
  const out: Expected[] = cancel(m, s.id);
  const p: Pointer = {
    type: pointerType, press: { clientX: s.x, clientY: s.y, ...modsOf(s) }, pos: { x: s.x, y: s.y },
    pressedAt: happenedAt(m, s.stamp), holdMs: limits(m).longPressMs, buffered: true,
  };
  m.held.set(s.id, p);
  const hand = isTouch(p) ? fingers(m).length : 0;
  if (hand < 2) out.push({ ...pointerDown(s.id, p), stage: 'press' });
  if (pointerType !== 'mouse' && m.held.size === 1) {
    p.holdType = pointerType;
    m.hold = { id: s.id, at: m.t + p.holdMs };
  }
  if (hand >= 2) {
    m.episode ??= { fingers: 0, spent: false, joinedAt: new Map(), moved: false, startedAt: Infinity, maxHoldMs: 0 };
    const e = m.episode;
    e.fingers = Math.max(e.fingers, hand);
    for (const [id, p] of fingers(m)) {
      if (e.joinedAt.has(id)) continue;
      e.joinedAt.set(id, { ...p.pos });
      if (p.pressedAt < e.startedAt) {
        e.startedAt = p.pressedAt;
        e.maxHoldMs = p.holdMs;
      }
      if (!p.buffered) e.spent = true;
    }
    for (const [id, p] of fingers(m)) {
      cancelHold(m, id);
      p.buffered = false;
    }
    m.last = null;
    out.push({ kind: 'multitouch', fingers: hand, ...geometry(m), ...modsOf(s) });
  }
  return out;
}

function episodeMoved(m: Model, id: number, to: Point): void {
  const from = m.episode?.joinedAt.get(id);
  if (m.episode && from && Math.hypot(to.x - from.x, to.y - from.y) > limits(m).tapPx) m.episode.moved = true;
}

const at = (s: SampleIn) => {
  const w = toWorld(s.x, s.y);
  return { pointerId: s.id, clientX: s.x, clientY: s.y, x: w.x, y: w.y, ...modsOf(s) };
};

export function move(m: Model, s: SampleIn): Expected[] {
  const out: Expected[] = [];
  const p = m.held.get(s.id);
  const to = { x: s.x, y: s.y };
  if (p) p.pos = to;
  if (p && isTouch(p)) episodeMoved(m, s.id, to);
  if (p?.buffered && Math.hypot(s.x - p.press.clientX, s.y - p.press.clientY) >= limits(m).dragPx) {
    p.buffered = false;
    m.last = null;
    cancelHold(m, s.id);
    out.push(pointerDown(s.id, p));
  }
  const hand = p && isTouch(p) ? fingers(m).length : 0;
  if (hand >= 2 && m.cfg.inFlight.includes(hand)) out.push({ kind: 'multitouch', fingers: hand, ...geometry(m), ...modsOf(s) });
  out.push({ kind: 'pointermove', ...at(s) });
  return out;
}

export function release(m: Model, s: SampleIn): { events: Expected[]; doubleClick?: 'handled' | 'unhandled' } {
  const out: Expected[] = [];
  const p = m.held.get(s.id);
  if (p) {
    const before = isTouch(p) ? fingers(m).length : 0;
    cancelHold(m, s.id);
    m.held.delete(s.id);
    if (isTouch(p)) {
      if (before >= 2) out.push({ kind: 'multitouch', fingers: before, end: 'commit', ...modsOf(s) });
      if (before > 2) out.push({ kind: 'multitouch', fingers: before - 1, ...geometry(m), ...modsOf(s) });
      episodeMoved(m, s.id, { x: s.x, y: s.y });
      m.episode?.joinedAt.delete(s.id);
      if (before === 2) {
        const e = m.episode;
        m.episode = null;
        const brief = e && happenedAt(m, s.stamp) - e.startedAt < e.maxHoldMs;
        if (e && brief && !e.moved && !e.spent) out.push({ kind: 'multitouchtap', fingers: e.fingers, ...modsOf(s) });
      }
    }
  }
  out.push({ kind: 'pointerup', ...at(s) });
  if (!p?.buffered) return { events: out };
  const w = toWorld(s.x, s.y);
  const pressWorld = toWorld(p.press.clientX, p.press.clientY);
  const click = { clientX: s.x, clientY: s.y, x: w.x, y: w.y, pressX: pressWorld.x, pressY: pressWorld.y, ...modsOf(s) };
  out.push({ kind: 'click', ...click });
  const t = happenedAt(m, s.stamp);
  const { maxMs, maxPx } = limits(m);
  const prev = m.last;
  if (!(prev && prev.pointerType === p.type && t - prev.t >= 0 && t - prev.t < maxMs && Math.hypot(s.x - prev.clientX, s.y - prev.clientY) < maxPx)) {
    m.last = { t, clientX: s.x, clientY: s.y, pointerType: p.type };
    return { events: out };
  }
  m.last = null;
  out.push({ kind: 'doubleclick', ...click });
  return { events: out, doubleClick: m.cfg.handles.includes('doubleclick') ? 'handled' : 'unhandled' };
}

export function cancel(m: Model, id: number): Expected[] {
  const p = m.held.get(id);
  if (!p) return [];
  const out: Expected[] = [];
  const before = isTouch(p) ? fingers(m).length : 0;
  m.held.delete(id);
  cancelHold(m, id);
  m.last = null;
  if (before >= 2) out.push({ kind: 'multitouch', fingers: before, end: 'cancel', ...modsOf(p.press) });
  if (before > 2) out.push({ kind: 'multitouch', fingers: before - 1, ...geometry(m), ...modsOf(p.press) });
  if (isTouch(p)) m.episode = null;
  out.push({ kind: 'pointercancel', pointerId: id, ...modsOf(p.press) });
  return out;
}

function fire(m: Model, id: number): Expected[] {
  const p = m.held.get(id);
  if (!p) return [];
  const where = pressOf(p);
  const out: Expected[] = [{ kind: 'longpress', ...where }];
  let handled = m.cfg.handles.includes('longpress');
  if (!handled) {
    out.push({ kind: 'contextmenu', ...where });
    handled = m.cfg.handles.includes('contextmenu');
  }
  if (handled) {
    p.buffered = false;
    m.last = null;
  }
  return out;
}

export function advance(m: Model, ms: number): Expected[] {
  m.t += ms;
  const due = m.hold && m.hold.at <= m.t ? m.hold : null;
  if (!due) return [];
  m.hold = null;
  return fire(m, due.id);
}

export function takeHold(m: Model): { events: Expected[]; holding: boolean } {
  const out: Expected[] = [];
  let holding = false;
  for (const [id, p] of m.held) {
    if (!p.holdType) continue;
    holding = true;
    if (m.hold?.id !== id) continue;
    m.hold = null;
    out.push(...fire(m, id));
  }
  return { events: out, holding };
}

export function reset(m: Model): void {
  m.hold = null;
  m.held.clear();
  m.episode = null;
}
