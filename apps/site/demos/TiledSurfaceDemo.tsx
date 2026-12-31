import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { asNodeId, pathNode, SceneCanvas, useScene, type SceneCanvasApi } from '@weasel-js/core';
import { watchDevicePixelRatio } from '@weasel-js/react';
import { move, pick } from '@weasel-js/editing/presets';
import { PathBuilder, type View } from '@weasel-js/geom';
import { createLoupe } from '@weasel-js/hud';
import { useHud, useHudContribution } from '@weasel-js/hud/react';
import { solid, type Fill } from '@weasel-js/paint';

const SURFACE_W = 820;
const SURFACE_H = 400;
const PANE_W = 380;
const PANE_H = 360;

const PANES = [
  { id: 'A', x: 20, y: 20, view: { x: 0, y: 0, scale: { x: 1, y: 1 } } as View,
    fill: '#2d7d46', bg: '#e8f0fb', loupe: false },
  { id: 'B', x: 420, y: 20, view: { x: -40, y: -30, scale: { x: 2, y: 2 } } as View,
    fill: '#2d5f9a', bg: '#fdf3d8', loupe: true },
] as const;

/** Pane-local, in pane B's empty lower-left corner. `tests/visual/tiled-surface.spec.ts`
 *  probes the lens here. */
const LOUPE_BOUNDS = { x: 10, y: 180, width: 140, height: 170 };

/** A pixel-mode loupe over one pane. Given the pane's api as `views`, it reads back
 *  this pane's pixels rather than the shared canvas's at the same offset. */
function PaneLoupe({ api, onColor }: {
  api: RefObject<SceneCanvasApi | null>; onColor: (hex: string | null) => void;
}) {
  const hud = useHud(api);
  useEffect(() => {
    const a = api.current;
    if (!a?.surface || !a.element) return;
    const loupe = createLoupe({
      hud,
      canvas: a.surface,
      input: a.element,
      views: a,
      requestRedraw: () => a.requestRedraw(),
      mode: 'pixel',
      bounds: LOUPE_BOUNDS,
      onColorChange: onColor,
    });
    a.requestRedraw();
    return () => { loupe.dispose(); };
  }, [hud, api, onColor]);
  return null;
}

/** A square with a square hole, filled even-odd, which the renderer draws through the stencil buffer. The hole
 *  stays open only while this pane's stencil state is its own. */
const RING = new PathBuilder().setFillRule('evenodd')
  .moveTo(40, 180).lineTo(140, 180).lineTo(140, 280).lineTo(40, 280).close()
  .moveTo(65, 205).lineTo(115, 205).lineTo(115, 255).lineTo(65, 255).close()
  .build();

function Pane({
  id, x, y, view, fill, bg, loupe, surface, onLoupeColor,
}: {
  id: string; x: number; y: number; view: View; fill: string; bg: string;
  loupe: boolean; surface: HTMLCanvasElement | null; onLoupeColor: (hex: string | null) => void;
}) {
  const apiRef = useRef<SceneCanvasApi | null>(null);
  const hudTool = useHudContribution();
  const [input, setInput] = useState<HTMLDivElement | null>(null);
  const scene = useScene<{ fill: Fill }, 'default'>({
    systemLayers: [{ id: 'default' }],
    initial: [
      { id: asNodeId('box'), kind: 'mark', layer: 'default',
        pose: { x: 40, y: 40, width: 100, height: 80 }, data: { fill: { paint: solid(fill) } } },
      { id: asNodeId('mark'), kind: 'mark', layer: 'default',
        pose: { x: 180, y: 150, width: 60, height: 60 }, data: { fill: { paint: solid('#c0392b') } } },
      pathNode('ring', RING, { fill: { paint: solid('#6b4c9a') } }),
    ],
  });

  return (
    <>
      <div
        ref={setInput}
        tabIndex={0}
        data-pane={id}
        className="ckd-tile-pane"
        style={{ left: x, top: y, width: PANE_W, height: PANE_H }}
      />
      {surface && input && (
        <>
          <SceneCanvas
            ref={apiRef}
            features={[pick, move]}
            width={PANE_W}
            height={PANE_H}
            scene={scene}
            view={view}
            paintInto={{ canvas: surface, x, y }}
            inputElement={input}
            backgroundFill={{ color: bg }}
            ambient={loupe ? [hudTool] : []}
          />
          {loupe && <PaneLoupe api={apiRef} onColor={onLoupeColor} />}
        </>
      )}
    </>
  );
}

function sizeSurface(c: HTMLCanvasElement): void {
  const dpr = window.devicePixelRatio || 1;
  c.width = Math.round(SURFACE_W * dpr);
  c.height = Math.round(SURFACE_H * dpr);
  c.style.width = `${SURFACE_W}px`;
  c.style.height = `${SURFACE_H}px`;
}

export function TiledSurfaceDemo() {
  const surfaceRef = useRef<HTMLCanvasElement | null>(null);
  const [surface, setSurface] = useState<HTMLCanvasElement | null>(null);
  const [color, setColor] = useState<string | null>(null);

  // The shared buffer is the host's to size. Each pane's renderer is handed
  // `gl` only — given the element it would resize it to its own pane. The panes
  // read the density at every paint and repaint when it changes, so the buffer
  // follows it too, or a pane lands outside it.
  useLayoutEffect(() => {
    const c = surfaceRef.current;
    if (!c) return;
    sizeSurface(c);
    setSurface(c);
    return watchDevicePixelRatio(() => { sizeSurface(c); });
  }, []);

  return (
    <>
      <div className="ckd-tile-surface" style={{ width: SURFACE_W, height: SURFACE_H }}>
        <canvas ref={surfaceRef} data-testid="tiled-surface" className="ckd-tile-canvas" />
        {PANES.map((p) => (
          <Pane key={p.id} {...p} surface={surface} onLoupeColor={setColor} />
        ))}
      </div>
      <span className="ckd-hint">
        under the right pane&apos;s aim: <span data-testid="loupe-color">{color ?? '—'}</span>
      </span>
    </>
  );
}
