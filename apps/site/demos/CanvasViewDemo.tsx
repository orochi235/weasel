import { useState } from 'react';
import { solid, type Fill } from '@weasel-js/paint';
import { asNodeId, CanvasView, SceneCanvas, useScene } from '@weasel-js/core';
import { PointerContextProvider, usePointerPosition } from '@weasel-js/routing/react';
import type { RectPose } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import { Button } from '@weasel-js/ui/components/Button';
import styles from './CanvasViewDemo.module.css';
import { DemoStage } from './DemoStage';
import { useSelection } from '@weasel-js/editing';
import * as presets from '@weasel-js/editing/presets';
import { fixedText } from './fixedText';

interface NodeData { fill: Fill }
type LayerId = 'default';

const W = 600, H = 400;

const COLORS = ['#7fb069', '#a48bd4', '#f0e0a8', '#e07a7a', '#5fb0c2'];
/** Where a random node's origin may land, and the most a node's size adds past it. */
const SPREAD = { x: -200, y: -100, width: 1000, height: 800, reach: 120 };
export function makeRandomScene() {
  const items = [];
  for (let i = 0; i < 12; i++) {
    items.push({
      id: asNodeId(`n${i}`),
      kind: 'mark' as const,
      layer: 'default' as LayerId,
      pose: {
        x: SPREAD.x + Math.random() * SPREAD.width,
        y: SPREAD.y + Math.random() * SPREAD.height,
        width: 60 + Math.random() * 60,
        height: 60 + Math.random() * 60,
      },
      data: { fill: { paint: solid(COLORS[i % COLORS.length]) } },
    });
  }
  return items;
}

/** PiP geometry: a 240×160 screen rect at 1.6×, lensing a 150×100 world slice. */
export const PIP = { width: 240, height: 160, scale: 1.6, margin: 8 };

/** Inner view for the PiP, centered on the first node. Aiming it at a fixed
 *  world rect instead leaves it empty on about half of this demo's randomly
 *  placed scenes, which reads as a broken view rather than an empty one. */
export function pipView(items: ReturnType<typeof makeRandomScene>): View {
  const p = items[0]!.pose;
  return {
    x: p.x + p.width / 2 - PIP.width / PIP.scale / 2,
    y: p.y + p.height / 2 - PIP.height / PIP.scale / 2,
    scale: { x: PIP.scale, y: PIP.scale },
  };
}

/** The inset nested in the PiP, at twice the PiP's zoom on the PiP's center. */
const ZOOM = { width: 80, height: 60, margin: 6 };
function zoomInto(pip: View, pipSize: { width: number; height: number }): View {
  const scale = { x: pip.scale.x * 2, y: pip.scale.y * 2 };
  return {
    x: pip.x + pipSize.width / 2 / pip.scale.x - ZOOM.width / 2 / scale.x,
    y: pip.y + pipSize.height / 2 / pip.scale.y - ZOOM.height / 2 / scale.y,
    scale,
  };
}

/** A `size` box in a corner of `outer`, `margin` in from its edges, shrunk to
 *  fit when `outer` is too small to hold it whole. */
export function insetBox(
  outer: { width: number; height: number },
  size: { width: number; height: number },
  margin: number,
  corner: { right?: boolean; bottom?: boolean },
): { x: number; y: number; width: number; height: number } {
  const width = Math.max(0, Math.min(size.width, outer.width - 2 * margin));
  const height = Math.max(0, Math.min(size.height, outer.height - 2 * margin));
  return {
    x: corner.right ? Math.max(margin, outer.width - width - margin) : margin,
    y: corner.bottom ? Math.max(margin, outer.height - height - margin) : margin,
    width,
    height,
  };
}

/** The overview inset's screen size, and a view fitting every node `makeRandomScene` can place. */
export const OVERVIEW_SIZE = { width: 180, height: 120 };
const overviewScale = Math.min(
  OVERVIEW_SIZE.width / (SPREAD.width + SPREAD.reach),
  OVERVIEW_SIZE.height / (SPREAD.height + SPREAD.reach),
);
export const OVERVIEW: View = { x: SPREAD.x, y: SPREAD.y, scale: { x: overviewScale, y: overviewScale } };

function PointerReadout() {
  const p = usePointerPosition();
  return (
    <span className={styles.readout}>
      {p ? `${p.viewId ?? 'canvas'} → (${fixedText(p.world.x)}, ${fixedText(p.world.y)})` : '—'}
    </span>
  );
}

export function CanvasViewDemo() {
  const [initial] = useState(makeRandomScene);
  const scene = useScene<NodeData, LayerId, RectPose>({
    systemLayers: [{ id: 'default' }],
    initial,
  });
  const selection = useSelection({ scene });
  const [view, setView] = useState<View>({ x: 0, y: 0, scale: { x: 1, y: 1 } });

  return (
    <PointerContextProvider>
      <div className={styles.demo}>
        <div className={styles.header}>
          <Button onClick={() => setView({ x: 0, y: 0, scale: { x: 1, y: 1 } })}>Reset</Button>
          <PointerReadout />
        </div>
        <DemoStage width={W} height={H}>
          <SceneCanvas
            features={[presets.view, presets.pick, presets.move]}
            className="ckd-canvas"
            scene={scene}
            selection={selection}
            view={view}
            onViewChange={setView}
          >
            {/* A second camera on the same scene. Input inside it routes
                through that camera: a click picks what it shows, a drag moves
                a node in its world units, and the wheel pans it alone. */}
            <CanvasView
              id="pip"
              bounds={(_outer, dims) => insetBox(dims, PIP, PIP.margin, { bottom: true })}
              defaultView={pipView(initial)}
              background="rgba(0,0,0,0.4)"
            />
            {/* Nested in the PiP: bounds are measured from the PiP's rect, the
                camera follows the PiP's as it pans, and a press inside lands
                in this view's world before the PiP's. */}
            <CanvasView
              id="pip-zoom"
              parent="pip"
              bounds={(_pip, size) => insetBox(size, ZOOM, ZOOM.margin, { right: true })}
              view={zoomInto}
              background="rgba(0,0,0,0.5)"
            />
            {/* Paint only: input over it reaches the canvas beneath. */}
            <CanvasView
              id="overview"
              interactive={false}
              bounds={(_outer, dims) => insetBox(dims, OVERVIEW_SIZE, 8, { right: true })}
              view={OVERVIEW}
              background="rgba(0,0,0,0.4)"
            />
          </SceneCanvas>
        </DemoStage>
      </div>
    </PointerContextProvider>
  );
}
