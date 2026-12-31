import { useState } from 'react';
import { asNodeId, CanvasView, SceneCanvas, useScene, ViewMarker } from '@weasel-js/core';
import { PointerContextProvider, usePointerPosition } from '@weasel-js/routing/react';
import type { View } from '@weasel-js/geom';
import * as presets from '@weasel-js/editing/presets';
import { solid, type Fill } from '@weasel-js/paint';
import styles from './CanvasViewDemo.module.css';
import { DemoStage } from './DemoStage';
import { fixedText } from './fixedText';

const COLORS = ['#7fb069', '#a48bd4', '#f0e0a8', '#e07a7a', '#5fb0c2'];

/** Every node `makeRandomScene` places lies inside this world rect. */
export const OVERVIEW = { x: -200, y: -100, width: 1120, height: 920 };

export function makeRandomScene() {
  return Array.from({ length: 12 }, (_, i) => ({
    id: asNodeId(`n${i}`),
    kind: 'mark' as const,
    layer: 'default' as const,
    pose: {
      // The first node is the one the PiP opens on, so it starts where the canvas shows it too.
      x: i === 0 ? 250 : OVERVIEW.x + Math.random() * 1000,
      y: i === 0 ? 20 : OVERVIEW.y + Math.random() * 800,
      width: 60 + Math.random() * 60,
      height: 60 + Math.random() * 60,
    },
    data: { fill: { paint: solid(COLORS[i % COLORS.length]) } },
  }));
}

/** The PiP's size on screen, and its zoom. */
export const PIP = { width: 240, height: 160, scale: 1.6, margin: 8 };

/** The PiP's opening camera, centered on the first node. */
export function pipView(items: ReturnType<typeof makeRandomScene>): View {
  const p = items[0]!.pose;
  return {
    x: p.x + p.width / 2 - PIP.width / PIP.scale / 2,
    y: p.y + p.height / 2 - PIP.height / PIP.scale / 2,
    scale: { x: PIP.scale, y: PIP.scale },
  };
}

const ZOOM = { width: 80, height: 60, margin: 6 };
/** A camera on the middle of the PiP's, at twice its zoom. */
function zoomInto(pip: View, size: { width: number; height: number }): View {
  const scale = { x: pip.scale.x * 2, y: pip.scale.y * 2 };
  return {
    x: pip.x + size.width / 2 / pip.scale.x - ZOOM.width / 2 / scale.x,
    y: pip.y + size.height / 2 / pip.scale.y - ZOOM.height / 2 / scale.y,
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
  const scene = useScene<{ fill: Fill }, 'default'>({ systemLayers: [{ id: 'default' }], initial });

  return (
    <PointerContextProvider>
      <div className={styles.demo}>
        <PointerReadout />
        <DemoStage width={600} height={400}>
          <SceneCanvas features={[presets.view, presets.pick, presets.move]} className="ckd-canvas" scene={scene}>
            <CanvasView
              id="pip"
              bounds={(_outer, dims) => insetBox(dims, PIP, PIP.margin, { bottom: true })}
              defaultView={pipView(initial)}
              background="rgba(0,0,0,0.4)"
            />
            {/* What the PiP shows, outlined on the main canvas. Dragging the outline aims the PiP. */}
            <ViewMarker id="pip-aim" source="pip" target={null} style={{ stroke: '#d8693d', width: 2 }} />
            {/* Nested: its bounds are measured from the PiP's rect, its camera follows the PiP's, and it
                takes a press before the PiP does. */}
            <CanvasView
              id="pip-zoom"
              parent="pip"
              bounds={(_pip, size) => insetBox(size, ZOOM, ZOOM.margin, { right: true })}
              view={zoomInto}
              background="rgba(0,0,0,0.5)"
            />
            {/* Holds a world rect to show rather than a camera, and lets input through to the canvas. */}
            <CanvasView
              id="overview"
              interactive={false}
              bounds={(_outer, dims) => insetBox(dims, { width: 180, height: 120 }, 8, { right: true })}
              aim={OVERVIEW}
              background="rgba(0,0,0,0.4)"
            />
          </SceneCanvas>
        </DemoStage>
      </div>
    </PointerContextProvider>
  );
}
