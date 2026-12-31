import { asNodeId, pathNode, SceneCanvas, useScene } from '@weasel-js/core';
import { pick } from '@weasel-js/editing/presets';
import { pathFromD } from '@weasel-js/geom';
import type { MarkerKey, Stroke } from '@weasel-js/paint';
import { paths } from '@weasel-js/path-tools/presets';
import { createTextPreset } from '@weasel-js/text-tools';
import { DemoStage } from './DemoStage';

const ROW_W = 150, ROW_H = 22, LABEL_W = 130, GAP = 36;
const COL_W = ROW_W + 20 + LABEL_W + 20;
const INK = { kind: 'solid' as const, color: '#1a130d' };
const FEATURES = [createTextPreset({ editor: false }), pick, paths];

/** A shallow chevron, so `markerMid` has an interior authored vertex to sit
 *  on and `orient` has a corner to bisect. */
const CHEVRON = pathFromD('M0 22 L75 0 L150 22');

const KEYS: MarkerKey[] = [
  'arrow', 'arrow-open', 'arrow-concave', 'triangle-hollow', 'diamond', 'diamond-hollow', 'circle',
  'square', 'bar', 'crow-one', 'crow-many', 'crow-zero-one', 'crow-one-many', 'crow-zero-many',
];
const PER_COL = Math.ceil(KEYS.length / 2);
const BELOW = 30 + PER_COL * GAP;

const row = (id: string, x: number, y: number, name: string, stroke: Stroke) => [
  pathNode(`row-${id}`, CHEVRON, { stroke }, { pose: { x, y, width: ROW_W, height: ROW_H } }),
  {
    id: asNodeId(`label-${id}`),
    kind: 'mark' as const,
    layer: 'default' as const,
    pose: { x: x + ROW_W + 20, y, width: LABEL_W, height: ROW_H },
    pickable: false,
    data: { text: name, style: { fontSize: 13 }, fill: { paint: INK } },
  },
];

const NODES = [
  ...KEYS.flatMap((key, i) => row(key, 40 + Math.floor(i / PER_COL) * COL_W, 30 + (i % PER_COL) * GAP, key, {
    paint: INK, width: 3, markerEnd: key,
  })),
  ...row('all-three', 40, BELOW, 'start / mid / end', {
    paint: INK, width: 3, markerStart: 'circle', markerMid: 'dot', markerEnd: 'arrow',
  }),
  // A thick translucent stroke, where the inset is plainly visible: without
  // it the ribbon would run under the head and out through the tip.
  ...row('inset-proof', 40 + COL_W, BELOW, 'inset, thick stroke', {
    paint: { kind: 'solid', color: '#b3452e', opacity: 0.55 }, width: 12, markerEnd: 'arrow',
  }),
];

export function StrokeMarkersDemo() {
  const scene = useScene<object, 'default'>({ systemLayers: [{ id: 'default' }], initial: NODES });
  return (
    <DemoStage width={40 + COL_W * 2} height={340}>
      <SceneCanvas className="ckd-canvas" scene={scene} features={FEATURES} />
    </DemoStage>
  );
}
