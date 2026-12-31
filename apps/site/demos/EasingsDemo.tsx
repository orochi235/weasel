import { useState } from 'react';
import { useAnimator } from '@weasel-js/animator/react';
import { asNodeId, SceneCanvas, scenePoseTarget, textCommandFromRuns, useScene } from '@weasel-js/core';
import type { DrawCommand } from '@weasel-js/core/renderer';
import { EASING_NAMES, EASINGS, lerp, linePath, polylineFromPoints, sampleEasing, type EasingName } from '@weasel-js/geom';
import { solid, type Fill } from '@weasel-js/paint';
import { Button } from '@weasel-js/ui/components/Button';
import { Field } from '@weasel-js/ui/components/Field';
import { Slider } from '@weasel-js/ui/components/Slider';
import styles from './EasingsDemo.module.css';
import { DemoStage } from './DemoStage';

interface Marker { id: EasingName; x: number; y: number; width: number; height: number; fill: Fill }

const W = 600;
/** Where a lane runs, labels to its left; the markers' overshoot stays inside it. */
const LANE_LEFT = 110;
const LANE_RIGHT = W - 24;
const ROW_HEIGHT = 22;
const TOP_PAD = 16;
const MARKER_SIZE = 14;
const PLOT_SAMPLES = 32;
const STRIP_HEIGHT = 8;

/** The lowest and highest values any easing reaches: Back and Elastic leave 0–1. */
export const EASED_RANGE = (() => {
  let low = 0, high = 1;
  for (const fn of Object.values(EASINGS)) {
    for (let s = 0; s <= 2000; s++) {
      const v = fn(s / 2000);
      low = Math.min(low, v);
      high = Math.max(high, v);
    }
  }
  return { low, high };
})();

/** A marker's x at eased value `v`: 0 and 1 are inset so the lowest and highest values reach the lane's ends. */
export const markerX = (v: number) =>
  lerp(LANE_LEFT, LANE_RIGHT - MARKER_SIZE, (v - EASED_RANGE.low) / (EASED_RANGE.high - EASED_RANGE.low));
const TRACK_LEFT = markerX(0);
const TRACK_RIGHT = markerX(1) + MARKER_SIZE;

/** How far down the curve strip an eased value `v` sits, `EASED_RANGE` spanning the strip. */
export const plotOffset = (v: number) => ((EASED_RANGE.high - v) / (EASED_RANGE.high - EASED_RANGE.low)) * STRIP_HEIGHT;

// One lane per easing, every lane the same length. After `linear`, the curves
// come in In/Out/InOut triples, and each variant keeps one color.
const VARIANT_COLORS = ['#d4a574', '#a8d469', '#a8c4d4'];
const colorOf = (i: number) => VARIANT_COLORS[i === 0 ? 0 : (i - 1) % VARIANT_COLORS.length];

const MARKERS = EASING_NAMES.map((id, i): Marker => ({
  id,
  x: markerX(0),
  y: TOP_PAD + i * ROW_HEIGHT + (ROW_HEIGHT - MARKER_SIZE) / 2,
  width: MARKER_SIZE,
  height: MARKER_SIZE,
  fill: { paint: solid(colorOf(i)) },
}));

const drawTracks = () => EASING_NAMES.flatMap((name, i): DrawCommand[] => {
  const top = TOP_PAD + i * ROW_HEIGHT;
  const y = top + ROW_HEIGHT / 2;
  // The curve's shape, plotted in a strip just under the track.
  const plot = sampleEasing(name, PLOT_SAMPLES + 1)
    .map((v, s) => ({ x: lerp(TRACK_LEFT, TRACK_RIGHT, s / PLOT_SAMPLES), y: y + 2 + plotOffset(v) }));
  return [
    textCommandFromRuns(
      LANE_LEFT - 8, top,
      [{ text: name, fill: { paint: solid('#a89878') } }],
      { fontSize: 11, align: 'right' },
      undefined, ROW_HEIGHT, 'center',
    ),
    { kind: 'path', path: linePath({ x: TRACK_LEFT, y }, { x: TRACK_RIGHT, y }), stroke: { paint: solid('#3a2e22'), width: 1 } },
    {
      kind: 'group',
      alpha: 0.5,
      children: [{ kind: 'path', path: polylineFromPoints(plot), stroke: { paint: solid(colorOf(i)), width: 1 } }],
    },
  ];
});

const LAYERS = { tracks: { layer: { id: 'tracks', label: 'Tracks', draw: drawTracks }, before: 'scene' } };

export function EasingsDemo() {
  const scene = useScene<Marker>({ items: MARKERS, subscribe: false });
  const animator = useAnimator();
  const [duration, setDuration] = useState(1400);

  const play = (): void => {
    animator.cancelAll();
    for (const name of EASING_NAMES) {
      const { pose } = scene.get(asNodeId(name))!;
      // The frames are pose overrides, and the destination is committed unrecorded, so a run is never an undo step.
      animator.tween({
        target: scenePoseTarget(scene, name)!,
        from: { ...pose, x: markerX(0) },
        to: { ...pose, x: markerX(1) },
        ms: duration,
        easing: name,
      });
    }
  };

  return (
    <div className="ckd-demo">
      <div className="ckd-toolbar">
        <Button onClick={play}>play all</Button>
        <Field label="duration" orientation="row" output={`${duration} ms`}>
          <Slider
            className={styles.slider}
            min={300} max={4000} step={100}
            thumbs={[{ value: duration }]}
            onInput={(ts) => setDuration(ts[0].value)}
            readoutPlacement="none"
          />
        </Field>
      </div>
      <DemoStage width={W} height={TOP_PAD * 2 + EASING_NAMES.length * ROW_HEIGHT}>
        <SceneCanvas
          className="ckd-canvas"
          scene={scene}
          layers={LAYERS}
        />
      </DemoStage>
    </div>
  );
}
