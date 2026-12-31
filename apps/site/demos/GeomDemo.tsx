import { useMemo, useState, useSyncExternalStore } from 'react';
import { asNodeId, SceneCanvas, useScene, worldPoses } from '@weasel-js/core';
import type { Scene } from '@weasel-js/core';
import type { DrawCommand } from '@weasel-js/core/renderer';
import { move, pick } from '@weasel-js/editing/presets';
import {
  boundsOfCoords,
  circlePath,
  cubicBounds,
  flattenCubicWithArcLen,
  linePath,
  nearestOnCubic,
  PathBuilder,
  rectPath,
  splitCubicAt,
  type Box,
  type CubicCoords,
} from '@weasel-js/geom';
import { createModeRegistry, type ModeDefinition } from '@weasel-js/modes';
import { Field } from '@weasel-js/ui/components/Field';
import { InlineRange } from '@weasel-js/ui/components/InlineRange';
import s from './GeomDemo.module.css';
import { DemoStage } from './DemoStage';
import { fixedText } from './fixedText';

const R = 7;

type Role = 'anchor' | 'control' | 'probe';
interface Dot { id: string; role: Role; x: number; y: number; width: number; height: number }

const node = (id: string, role: Role, cx: number, cy: number): Dot =>
  ({ id, role, x: cx - R, y: cy - R, width: R * 2, height: R * 2 });

const INITIAL: Dot[] = [
  node('p0', 'anchor', 90, 270),
  node('p1', 'control', 170, 40),
  node('p2', 'control', 560, 300),
  node('p3', 'anchor', 540, 220),
  node('probe', 'probe', 330, 110),
];
const CURVE_IDS = ['p0', 'p1', 'p2', 'p3'] as const;

// The curve is these five dots, so the one mode allows picking and moving them but not
// `scene.edit`, which the move preset's Alt-drag clone needs.
const ADJUST: ModeDefinition = { id: 'adjust', kind: 'soft', allows: ['node.select', 'selection.transform'], scoping: false };

const INK = { color: '#1a1a1a' };
const MUTED = { color: '#9a9a9a' };
const TIGHT = { color: '#2f7fd0' };
const PROBE = { color: '#c0392b' };
const AT_T = { color: '#e08a1e' };

type Point = { x: number; y: number };

const lengthOf = (c: CubicCoords) => flattenCubicWithArcLen(...c, 0.25, [], []);

function measure(centers: Map<string, Point>, t: number) {
  const [a, b, c, d] = CURVE_IDS.map((id) => centers.get(id)!);
  const probe = centers.get('probe')!;
  const curve: CubicCoords = [a.x, a.y, b.x, b.y, c.x, c.y, d.x, d.y];
  const [before] = splitCubicAt(...curve, t);
  return {
    curve,
    probe,
    hull: boundsOfCoords(curve)!,
    tight: cubicBounds(...curve),
    length: lengthOf(curve),
    /** The curve up to t, a cubic of its own. */
    before,
    beforeLength: lengthOf(before),
    near: nearestOnCubic(probe.x, probe.y, ...curve),
  };
}

const boxPath = (b: Box) => rectPath(b[0], b[1], b[2] - b[0], b[3] - b[1]);
const curvePath = (c: CubicCoords) => new PathBuilder().moveTo(c[0], c[1]).curveTo(c[2], c[3], c[4], c[5], c[6], c[7]).build();
/** A cubic's control polygon: a line through its ends and its control points, in order. */
const controlPolygon = (c: CubicCoords) => new PathBuilder().moveTo(c[0], c[1]).lineTo(c[2], c[3]).lineTo(c[4], c[5]).lineTo(c[6], c[7]).build();

function drawMeasure({ curve, probe, hull, tight, before, near }: ReturnType<typeof measure>): DrawCommand[] {
  const [x0, y0, x1, y1, x2, y2, x3, y3] = curve;
  const thin = (paint: { color: string }, dash?: number[]) => ({ paint, width: { px: 1 }, dash });
  return [
    { kind: 'path', path: boxPath(hull), stroke: thin(MUTED, [4, 4]) },
    { kind: 'path', path: boxPath(tight), stroke: thin(TIGHT) },
    { kind: 'path', path: linePath({ x: x0, y: y0 }, { x: x1, y: y1 }), stroke: thin(MUTED) },
    { kind: 'path', path: linePath({ x: x3, y: y3 }, { x: x2, y: y2 }), stroke: thin(MUTED) },
    { kind: 'path', path: curvePath(curve), stroke: { paint: INK, width: { px: 2.5 } } },
    { kind: 'path', path: controlPolygon(before), stroke: thin(AT_T, [4, 3]) },
    { kind: 'path', path: curvePath(before), stroke: { paint: AT_T, width: { px: 2.5 } } },
    { kind: 'path', path: linePath(probe, near), stroke: thin(PROBE, [3, 3]) },
    { kind: 'path', path: circlePath(near.x, near.y, 4), fill: { paint: PROBE } },
    { kind: 'path', path: circlePath(before[6], before[7], 5), fill: { paint: AT_T } },
  ];
}

/** Each dot's center as shown, a drag's in-flight pose included. */
function centersOf<L extends string>(scene: Scene<Dot, L, Dot>) {
  const world = worldPoses(scene);
  const out = new Map<string, Point>();
  for (const d of INITIAL) {
    const p = world(asNodeId(d.id));
    out.set(d.id, { x: p.x + p.width / 2, y: p.y + p.height / 2 });
  }
  return out;
}

/** A dot drawn where its pose puts it: a move writes the pose, never the data. */
export function drawDot(role: Role, p: Point): DrawCommand[] {
  const circle = circlePath(p.x + R, p.y + R, R - 1);
  if (role === 'anchor') return [{ kind: 'path', path: circle, fill: { paint: INK } }];
  if (role === 'probe') return [{ kind: 'path', path: circle, fill: { paint: PROBE } }];
  return [{ kind: 'path', path: circle, fill: { paint: { color: '#ffffff' } }, stroke: { paint: INK, width: { px: 1.5 } } }];
}

/** Percent of the curve's length up to t; a curve of no length has none to share. */
export const splitShare = (m: { length: number; beforeLength: number }) =>
  m.length > 0 ? (100 * m.beforeLength) / m.length : 0;

const fmt = (n: number) => fixedText(n, 1).padStart(6, '\u2007');
const boxSize = (b: Box) => `${fmt(b[2] - b[0])} × ${fmt(b[3] - b[1])}`;

export function GeomDemo() {
  const [t, setT] = useState(0.5);
  const scene = useScene<Dot>({ items: INITIAL });
  const modes = useMemo(() => createModeRegistry({ modes: [ADJUST], initial: ADJUST.id }), []);
  // A drag previews through the scene's pose overrides, so the table follows it before it commits.
  useSyncExternalStore(scene.overrides.subscribe, scene.overrides.getGeneration);

  const m = measure(centersOf(scene), t);

  const rows = [
    { fn: 'boundsOfCoords', swatch: s.swatchHull, what: 'box around the control points', value: boxSize(m.hull) },
    { fn: 'cubicBounds', swatch: s.swatchTight, what: 'box around the curve itself', value: boxSize(m.tight) },
    { fn: 'flattenCubicWithArcLen', what: 'length of the curve', value: fmt(m.length) },
    { fn: 'splitCubicAt', swatch: s.swatchT, what: 'share of the length up to t', value: `${fmt(splitShare(m))}%` },
    {
      fn: 'nearestOnCubic', swatch: s.swatchProbe,
      what: `probe to the nearest point on the curve, at t = ${m.near.t.toFixed(2)}`, value: fmt(m.near.distance),
    },
  ];

  return (
    <div className={s.demo}>
      <DemoStage width={620} height={360}>
        <SceneCanvas
          features={[pick, move]}
          className="ckd-canvas"
          backgroundFill={{ color: '#ffffff' }}
          scene={scene}
          modes={modes}
          layers={{
            scene: { drawOne: (n, p) => drawDot(n.data.role, p) },
            curve: { layer: { id: 'curve', label: 'Curve', draw: () => drawMeasure(m) }, before: 'scene' },
          }}
        />
      </DemoStage>
      <Field orientation="row" className={s.control} label={<><code>splitCubicAt</code> t</>} output={t.toFixed(2)}>
        <InlineRange
          min={0} max={1} step={0.01} value={t}
          className={s.slider}
          data-testid="t"
          onChange={(e) => setT(Number(e.target.value))}
        />
      </Field>
      <table className={s.table}>
        <tbody>
          {rows.map((row) => (
            <tr key={row.fn}>
              <td className={s.fn}>{row.swatch && <span className={row.swatch} />}{row.fn}</td>
              <td>{row.what}</td>
              <td className={s.num}>{row.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
