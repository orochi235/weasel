import { afterEach, describe, expect, it, vi } from 'vitest';
import { pathToD, type Path } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import { asNodeId, type RectPose, type SceneNode } from '@weasel-js/core';
import { MEASURE_PAINTER, MEASURE_TICK_PX, measureDrawCommands } from './measurePainter';
import { measureEndsOf, measureNode } from './measurement';

const POSE: RectPose = { x: 0, y: 0, width: 100, height: 0 };
const node = { id: 'm', kind: 'node', pose: POSE, data: { measure: { start: { x: 0, y: 0 }, end: { x: 100, y: 0 } } } } as unknown as SceneNode<unknown, string, unknown>;

/** How far the tick at the start reaches either side of the line, which runs along y = 0, in world units. */
const tickHalf = (cmds: readonly DrawCommand[]): number => {
  const ds = cmds.map((c) => pathToD((c as { path: Path }).path));
  const ys = ds.map((d) => [...d.matchAll(/-?\d+(?:\.\d+)?(?:e-?\d+)?/g)].map(Number).filter((_, i) => i % 2 === 1));
  return Math.max(...ys.flatMap((y) => y.map(Math.abs)));
};

afterEach(() => vi.unstubAllGlobals());

describe('MEASURE_PAINTER', () => {
  it('sizes its ticks in screen pixels at the view scale the frame paints at, whatever the window density', () => {
    vi.stubGlobal('devicePixelRatio', 1);
    const cmds = MEASURE_PAINTER.paint(node, POSE, { pixelScale: 4, scale: 2 }) as DrawCommand[];
    expect(tickHalf(cmds)).toBeCloseTo(MEASURE_TICK_PX / 2);
  });

  it('draws world-sized ticks with no view to size them against', () => {
    const cmds = MEASURE_PAINTER.paint(node, POSE, undefined) as DrawCommand[];
    expect(tickHalf(cmds)).toBeCloseTo(MEASURE_TICK_PX);
  });

  it("leaves a node whose data.measure is not a measurement's ends to its own painter", () => {
    const withMeasure = (measure: unknown) =>
      ({ id: 'n', kind: 'mark', pose: POSE, data: { measure } }) as unknown as SceneNode<unknown, string, unknown>;
    const p = { x: 1, y: 2 };
    for (const measure of [
      { start: 1, end: 4 },
      { start: '09:00', end: '17:00' },
      { start: { x: 1 }, end: p },
      { start: p, end: { y: 2 } },
      { start: { x: Number.NaN, y: 0 }, end: p },
      { start: p, end: { x: 0, y: Infinity } },
      { start: { x: '1', y: '2' }, end: p },
      { start: p, end: p, frames: 'f' },
      { start: p, end: p, frames: { start: 3, end: null } },
      { start: p, end: p, frames: { start: null } },
    ]) {
      expect(measureEndsOf(withMeasure(measure))).toBeNull();
      expect(MEASURE_PAINTER.matches(withMeasure(measure))).toBe(false);
    }
    expect(MEASURE_PAINTER.matches(withMeasure({ start: p, end: { x: 3, y: 4 }, frames: { start: 'f', end: null } }))).toBe(true);
  });

  it("draws the committed ticks on screen as the draft drew them, at unequal and mirrored zoom", () => {
    /** Each command's points, as pairs. */
    const pts = (cmds: readonly DrawCommand[]) => cmds.map((c) => {
      const n = [...pathToD((c as { path: Path }).path).matchAll(/-?\d+(?:\.\d+)?(?:e-?\d+)?/g)].map(Number);
      return n.flatMap((v, i) => (i % 2 === 0 ? [{ x: v, y: n[i + 1]! }] : []));
    });
    const start = { x: 10, y: 20 };
    const end = { x: 40, y: 50 };
    const m = measureNode(asNodeId('m'), 'notes', start, end) as unknown as SceneNode<unknown, string, unknown>;
    for (const scale of [{ x: 4, y: 1 }, { x: -4, y: 1 }, { x: 1, y: -3 }, { x: 0.5, y: 2 }]) {
      const toScreen = (p: { x: number; y: number }) => ({ x: p.x * scale.x, y: p.y * scale.y });
      const draft = pts(measureDrawCommands(toScreen(start), toScreen(end), { x: 1, y: 1 }));
      const k = Math.sqrt(Math.abs(scale.x * scale.y));
      const committed = pts(MEASURE_PAINTER.paint(m, m.pose, { scale: k, viewScale: scale }) as DrawCommand[])
        .map((line) => line.map(toScreen));
      expect(committed.length).toBe(draft.length);
      committed.forEach((line, i) => line.forEach((p, j) => {
        const q = draft[i]![j]!;
        // A tick's ends may come out in either order under a mirror.
        const r = Math.hypot(p.x - q.x, p.y - q.y) < 1e-3 ? q : draft[i]![line.length - 1 - j]!;
        expect(p.x).toBeCloseTo(r.x, 4);
        expect(p.y).toBeCloseTo(r.y, 4);
      }));
    }
  });
});
