/**
 * Stateful property tests of a HUD window: presses, moves, releases, cancels, `setBounds`, draws at any canvas size,
 * and hides, interleaved, against a model of its drag. Every step checks the bounds, the frame's revision, and what
 * `onMove`, `onResize`, `onClose`, and `onContentClick` heard. A drag also has to come out the same when the window
 * and every point move together.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { resolveTheme, weaselTheme } from '@weasel-js/theme';
import { runs, tally, timeoutFor } from '../../pbt.fixture';
import type { WidgetBounds } from '../../widget';
import { createWindow } from './window';
import { applyWindowDrag, DEFAULT_WINDOW_METRICS, zoneAt, type WindowMetrics, type WindowZone } from './zones';

const RUNS = 200;
const tokens = resolveTheme(weaselTheme, { mode: 'dark' });
const drawCtx = (width: number, height: number) => ({ dims: { width, height }, defaultFont: 'D', color: () => '#000000', tokens });

type Cmd =
  | { t: 'down' | 'move' | 'up'; x: number; y: number }
  | { t: 'cancel' }
  | { t: 'bounds'; b: WidgetBounds }
  | { t: 'draw'; width: number; height: number }
  | { t: 'hide'; hidden: boolean };

const pt = fc.integer({ min: -40, max: 640 });
const rectArb = fc.record({ x: pt, y: pt, width: fc.integer({ min: 1, max: 400 }), height: fc.integer({ min: 1, max: 300 }) });
/** A point inside `b`, from its left or right edge, often in its frame, where the zones are thin. */
const near = fc.record({ right: fc.boolean(), fx: fc.oneof({ arbitrary: fc.integer({ min: -3, max: 24 }), weight: 2 }, fc.integer({ min: 0, max: 400 })), fy: fc.oneof({ arbitrary: fc.integer({ min: -3, max: 30 }), weight: 2 }, fc.integer({ min: 0, max: 300 })) });

/** A pointer's travel from its press: often under the drag threshold, or none at all. */
const delta = fc.oneof(fc.constant(0), fc.integer({ min: -4, max: 4 }), fc.integer({ min: -300, max: 300 }));

/** True three times in four: most presses land on the window, and most releases near their press. */
const mostly = fc.oneof(fc.constant(true), fc.constant(true), fc.constant(true), fc.constant(false));

const cmdsFor = fc.array(fc.oneof(
  { arbitrary: fc.record({ t: fc.constant('down' as const), at: near, x: pt, y: pt, rel: mostly }), weight: 3 },
  { arbitrary: fc.record({ t: fc.constantFrom('move' as const, 'up' as const), x: pt, y: pt, rel: mostly, dx: delta, dy: delta }), weight: 5 },
  { arbitrary: fc.record({ t: fc.constant('cancel' as const) }), weight: 1 },
  { arbitrary: fc.record({ t: fc.constant('bounds' as const), b: rectArb }), weight: 1 },
  { arbitrary: fc.record({ t: fc.constant('draw' as const), width: fc.integer({ min: 0, max: 900 }), height: fc.integer({ min: 0, max: 700 }) }), weight: 1 },
  { arbitrary: fc.record({ t: fc.constant('hide' as const), hidden: fc.boolean() }), weight: 1 },
), { maxLength: 50, size: 'max' });

const config = fc.record({
  titlebar: fc.boolean(),
  interior: fc.constantFrom('claim' as const, 'pass' as const),
  minW: fc.option(fc.integer({ min: 0, max: 200 }), { nil: undefined }),
  minH: fc.option(fc.integer({ min: 0, max: 200 }), { nil: undefined }),
  metrics: fc.option(fc.record({ edge: fc.integer({ min: 1, max: 20 }), grip: fc.integer({ min: 1, max: 24 }) }), { nil: undefined }),
  start: rectArb,
});
type Config = typeof config extends fc.Arbitrary<infer T> ? T : never;

interface Model {
  b: WidgetBounds;
  drag: WindowZone | null;
  press: WindowZone | null;
  start: WidgetBounds;
  origin: { x: number; y: number };
  /** Where the press was last dragged to, from its first move on. */
  at: { x: number; y: number } | null;
  dims: { width: number; height: number } | null;
  /** How many times the canvas size has changed, and how many it had at the press. */
  gen: number;
  pressGen: number;
  heard: string[];
}

/** The metrics a window built from `c` lays itself out in. */
function metricsOf(c: Config): WindowMetrics {
  const m = { ...DEFAULT_WINDOW_METRICS, ...c.metrics };
  // A titlebar keeps a strip below the north band; a grip strip holds its dots (6.2 px tall) below it.
  if (c.titlebar) return { ...m, titleH: Math.max(m.titleH, m.edge + 1) };
  if (c.interior !== 'pass') return { ...m, titleH: m.edge };
  const grip = Math.max(m.grip, m.edge + 6.2);
  return { ...m, titleH: grip, grip };
}

function modelOf(c: Config) {
  const m = metricsOf(c);
  // Never less than the bands around a 1 px interior, nor, with a titlebar, than its close box across.
  const minW = Math.max(c.minW ?? 80, c.titlebar ? m.edge * 2 + m.closeSize : m.edge * 2 + 1);
  const minH = Math.max(c.minH ?? m.titleH + m.edge + 40, m.titleH + m.edge + 1);
  const sized = (b: WidgetBounds) => ({ ...b, width: Math.max(minW, b.width), height: Math.max(minH, b.height) });
  const clamp = (s: Model, b: WidgetBounds) => (s.dims
    ? { ...b, x: Math.max(0, Math.min(b.x, s.dims.width - b.width)), y: Math.max(0, Math.min(b.y, s.dims.height - b.height)) }
    : b);
  const asDrag = (z: WindowZone | null): WindowZone | null => {
    if (c.titlebar) return z;
    if (z === 'close') return 'title';
    return c.interior !== 'pass' && z === 'content' ? 'title' : z;
  };
  const same = (a: WidgetBounds, b: WidgetBounds) => a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
  const report = (s: Model) => { s.heard.push(`${s.drag === 'title' ? 'move' : 'resize'} ${s.b.x},${s.b.y},${s.b.width},${s.b.height}`); };

  const init = (): Model => {
    const b = sized(c.start);
    return { b, drag: null, press: null, start: b, origin: { x: 0, y: 0 }, at: null, dims: null, gen: 0, pressGen: 0, heard: [] };
  };

  /** A north pull stops at the canvas top, or at the top it began above it, its bottom held, short of the minimum. */
  const holdTop = (s: Model, b: WidgetBounds): WidgetBounds => {
    if (!s.dims || !(s.drag === 'n' || s.drag === 'ne' || s.drag === 'nw')) return b;
    const limit = Math.min(0, s.start.y);
    if (b.y >= limit) return b;
    const bottom = s.start.y + s.start.height;
    const height = Math.max(minH, bottom - limit);
    return { ...b, y: bottom - height, height };
  };
  /** A press on the close box, or on an interior that is no handle, moves nothing. */
  const moves = (z: WindowZone | null) => z !== null && z !== 'close' && z !== 'content';
  const dragTo = (s: Model, to: { x: number; y: number }): boolean => {
    // An edit begins at its first input, from the window as it is by then.
    if (!s.at) s.start = s.b;
    s.at = { x: to.x, y: to.y };
    if (!moves(s.drag)) return false;
    const dragged = applyWindowDrag(s.start, s.drag!, to.x - s.origin.x, to.y - s.origin.y, minW, minH);
    const next = s.drag === 'title' ? clamp(s, dragged) : holdTop(s, dragged);
    if (same(next, s.b)) return false;
    s.b = next; report(s);
    return true;
  };
  /** A cancel puts back where the drag began — pulled onto the canvas if its size changed since the press — and reports
   *  it only when that is somewhere else. */
  const putBack = (s: Model): boolean => {
    const to = s.gen !== s.pressGen ? clamp(s, s.start) : s.start;
    const back = moves(s.drag) && s.at !== null && !same(s.b, to);
    if (back) { s.b = to; report(s); }
    s.drag = null; s.press = null; s.at = null;
    return back;
  };

  /** Applies `cmd`; whether the frame changed. */
  const step = (s: Model, cmd: Cmd): boolean => {
    switch (cmd.t) {
      case 'down': {
        // A press while one is held says that one's release was lost.
        const back = putBack(s);
        s.press = zoneAt(s.b, m, cmd.x, cmd.y, c.titlebar);
        s.drag = asDrag(s.press); s.start = s.b; s.origin = { x: cmd.x, y: cmd.y }; s.pressGen = s.gen;
        return back;
      }
      case 'move':
        return s.drag !== null && dragTo(s, cmd);
      case 'up': {
        // The release point is dragged to only where the pointer has moved since it last was.
        const moved = s.drag !== null && s.at !== null && (s.at.x !== cmd.x || s.at.y !== cmd.y) && dragTo(s, cmd);
        if (s.drag === 'close' && zoneAt(s.b, m, cmd.x, cmd.y, c.titlebar) === 'close') s.heard.push('close');
        else if (s.press === 'content' && !s.at && zoneAt(s.b, m, cmd.x, cmd.y, c.titlebar) === 'content') s.heard.push(`click ${cmd.x},${cmd.y}`);
        s.drag = null; s.press = null; s.at = null;
        return moved;
      }
      case 'cancel':
        return putBack(s);
      case 'bounds':
        s.b = clamp(s, sized(cmd.b)); s.drag = null; s.press = null; s.at = null;
        return true;
      case 'draw': {
        if (!(cmd.width > 0 && cmd.height > 0)) return false;
        const was = s.dims;
        s.dims = { width: cmd.width, height: cmd.height };
        if (was && was.width === cmd.width && was.height === cmd.height) return false;
        s.gen++;
        const held = clamp(s, s.b);
        if (same(held, s.b)) return false;
        s.b = held;
        s.heard.push(`move ${held.x},${held.y},${held.width},${held.height}`);
        return true;
      }
      case 'hide':
        if (cmd.hidden) putBack(s);
        return true;
    }
  };
  return { init, step };
}

type Raw =
  | { t: 'down'; at: { right: boolean; fx: number; fy: number }; x: number; y: number; rel: boolean }
  | { t: 'move' | 'up'; x: number; y: number; rel: boolean; dx: number; dy: number }
  | Exclude<Cmd, { t: 'down' | 'move' | 'up' }>;

/** `raw` made concrete against the model: a press placed in the window's frame or anywhere, a move or release
 *  some way from the press or anywhere. */
function concrete(s: Model, raw: Raw): Cmd {
  if (raw.t === 'down') return raw.rel ? { t: 'down', x: raw.at.right ? s.b.x + s.b.width - 1 - raw.at.fx : s.b.x + raw.at.fx, y: s.b.y + raw.at.fy } : { t: 'down', x: raw.x, y: raw.y };
  if (raw.t === 'move' || raw.t === 'up') return raw.rel ? { t: raw.t, x: s.origin.x + raw.dx, y: s.origin.y + raw.dy } : { t: raw.t, x: raw.x, y: raw.y };
  return raw;
}

function run(c: Config, raws: readonly Raw[], seen?: ReturnType<typeof tally>) {
  const model = modelOf(c);
  const s = model.init();
  const heard: string[] = [];
  const win = createWindow({
    id: 'w', ...c.start, title: 'W', titlebar: c.titlebar, interior: c.interior,
    ...(c.minW !== undefined ? { minWidth: c.minW } : {}), ...(c.minH !== undefined ? { minHeight: c.minH } : {}),
    ...(c.metrics !== undefined ? { metrics: c.metrics } : {}),
    onMove: (b) => heard.push(`move ${b.x},${b.y},${b.width},${b.height}`),
    onResize: (b) => heard.push(`resize ${b.x},${b.y},${b.width},${b.height}`),
    onClose: () => heard.push('close'),
    onContentClick: (p) => heard.push(`click ${p.x},${p.y}`),
  });
  const cmds: Cmd[] = [];
  for (const raw of raws) {
    const cmd = concrete(s, raw);
    cmds.push(cmd);
    const deps = win.deps!(drawCtx(0, 0));
    const changed = model.step(s, cmd);
    switch (cmd.t) {
      case 'down': case 'move': case 'up': win.onPointer({ type: cmd.t, x: cmd.x, y: cmd.y, native: null }); break;
      case 'cancel': win.onPointer({ type: 'cancel', native: null }); break;
      case 'bounds': win.setBounds(cmd.b); break;
      case 'draw': win.draw(drawCtx(cmd.width, cmd.height)); break;
      case 'hide': win.setHidden(cmd.hidden); break;
    }
    expect(win.bounds).toEqual(s.b);
    expect(heard).toEqual(s.heard);
    expect(win.deps!(drawCtx(0, 0)) !== deps).toBe(changed);
    if (seen && changed && cmd.t === 'move') seen.hit(s.drag === 'title' ? 'moved' : 'resized');
    if (seen && cmd.t === 'cancel' && changed) seen.hit('put back');
  }
  if (seen) for (const h of s.heard) if (h === 'close' || h.startsWith('click')) seen.hit(h === 'close' ? 'close' : 'click');
  return { win, heard, cmds };
}

describe('createWindow', () => {
  it('moves, resizes, closes, and reports clicks as a model of its drag does', async () => {
    const seen = tally();
    await fc.assert(fc.property(config, cmdsFor, (c, raws) => { run(c, raws as Raw[], seen); }), runs(RUNS));
    seen.atLeast('moved', 5);
    seen.atLeast('resized', 20);
    seen.atLeast('put back', 2);
    seen.atLeast('click', 10);
    seen.atLeast('close', 1);
  }, timeoutFor(RUNS, 20));

  it('drags alike when the window and every point move together, with no canvas to keep it on', async () => {
    const noDraws = cmdsFor.map((cs) => cs.filter((c) => c.t !== 'draw'));
    await fc.assert(fc.property(config, noDraws, pt, pt, (c, raws, tx, ty) => {
      const shift = (r: Raw): Raw => {
        if (r.t === 'down') return r.rel ? r : { ...r, x: r.x + tx, y: r.y + ty };
        if (r.t === 'move' || r.t === 'up') return r.rel ? r : { ...r, x: r.x + tx, y: r.y + ty };
        if (r.t === 'bounds') return { ...r, b: { ...r.b, x: r.b.x + tx, y: r.b.y + ty } };
        return r;
      };
      const a = run(c, raws as Raw[]);
      const b = run({ ...c, start: { ...c.start, x: c.start.x + tx, y: c.start.y + ty } }, (raws as Raw[]).map(shift));
      expect(b.win.bounds).toEqual({ ...a.win.bounds, x: a.win.bounds.x + tx, y: a.win.bounds.y + ty });
      expect(b.heard.map((h) => h.split(' ')[0])).toEqual(a.heard.map((h) => h.split(' ')[0]));
    }), runs(RUNS));
  }, timeoutFor(RUNS, 20));
});
