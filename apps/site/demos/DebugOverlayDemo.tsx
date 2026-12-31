import { useEffect, useRef, useState } from 'react';
import { solid } from '@weasel-js/paint';
import { rasterToPng, debugSnapshotArgs, renderDebugSnapshot, SceneCanvas, useLatest, useScene, warmRender } from '@weasel-js/core';
import { gridSnapSource } from '@weasel-js/guides';
import type {
  DebugFlags,
  DebugFeature,
  Dims,
  Fill,
  SceneCanvasApi,
} from '@weasel-js/core';
import { Button } from '@weasel-js/ui/components/Button';
import { SegmentedBar } from '@weasel-js/ui/components/Segmented';
import { DemoStage } from './DemoStage';
import * as presets from '@weasel-js/editing/presets';

interface Box { id: string; x: number; y: number; width: number; height: number; fill: Fill }

const W = 520, H = 320;
const SNAP = { sources: [gridSnapSource({ spacing: 20 })] };

const INITIAL: Box[] = [
  { id: 'a', x:  60, y:  60, width: 80, height: 60, fill: { paint: solid('#d4c4a8') } },
  { id: 'b', x: 220, y: 100, width: 100, height: 80, fill: { paint: solid('#a8c4d4') } },
  { id: 'c', x: 380, y:  60, width: 80, height: 60, fill: { paint: solid('#c4d4a8') } },
];

const FEATURES: { key: DebugFeature; label: string; help: string }[] = [
  { key: 'bounds',   label: 'bounds',   help: 'AABB the kit derives from each object\'s pose (drives selection chrome, area-select, snap math).' },
  { key: 'origins',  label: 'origins',  help: 'Pose-origin point — top-left for rects, configurable for other pose shapes.' },
  { key: 'hitboxes', label: 'hitboxes', help: 'Every shape the pointer hit-test considers (body rects, corner handles, rotation handle).' },
  { key: 'handles',  label: 'handles',  help: 'Resize / rotate handle positions exactly where the gesture-side computes them.' },
  { key: 'snap',     label: 'snap',     help: 'Snap candidates considered during the most recent gesture — green ring = accepted, dim ring = considered.' },
  { key: 'layers',   label: 'layers',   help: 'Layer-id + space + draw-order labels in the corner. Use to debug layer ordering.' },
  { key: 'ids',      label: 'ids',      help: 'Per-node id label rendered at the top-left of each tracked bounds — useful for tying scene ids to what you see on the canvas.' },
  { key: 'fps',      label: 'fps',      help: 'Frame panel (top-left): repaint rate and interval, then the last paint\'s CPU time and GL draw calls, in total and per render layer.' },
  { key: 'viewport', label: 'viewport', help: 'The last pan or zoom: the viewport it started from, outlined in the current view, and the world point it held fixed. Wheel to pan, Cmd/Ctrl+wheel to zoom, hold Space and drag to pan.' },
];

const NONE: Record<DebugFeature, boolean> = {
  bounds: false, origins: false, hitboxes: false, handles: false,
  snap: false, layers: false, ids: false, fps: false, viewport: false,
};

/** The canvas's CSS background, which the GL canvas composites over. */
const backgroundOf = (el: HTMLElement | null) => (el ? getComputedStyle(el).backgroundColor : '') || undefined;

export function DebugOverlayDemo() {
  const scene = useScene<Box>({ items: INITIAL });

  const [enabled, setEnabled] = useState<Record<DebugFeature, boolean>>({
    ...NONE, bounds: true, origins: true,
  });
  const canvasRef = useRef<SceneCanvasApi | null>(null);
  const [size, setSize] = useState<Dims>({ width: W, height: H });
  const [shot, setShot] = useState<{ url: string; size: Dims } | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  // One object URL at a time: revoke the last when a new one replaces it or the demo unmounts.
  useEffect(() => () => { if (shot) URL.revokeObjectURL(shot.url); }, [shot]);
  const live = useRef(false);
  useEffect(() => {
    live.current = true;
    return () => { live.current = false; };
  }, []);

  const allOn = () =>
    setEnabled(Object.fromEntries(Object.keys(NONE).map((k) => [k, true])) as Record<DebugFeature, boolean>);
  const allOff = () => setEnabled(NONE);

  const debug: DebugFlags | false = Object.values(enabled).some(Boolean) ? enabled : false;

  const sizeRef = useLatest(size);
  const debugRef = useLatest(debug);
  /** What the canvas shows now: its view, its size, and the debug records of its last frame, which the sink
   *  keeps live. */
  const snapshotArgs = (api: SceneCanvasApi, sink: NonNullable<ReturnType<SceneCanvasApi['getDebug']>>, config: DebugFlags) => ({
    scene,
    view: api.getView(),
    size: sizeRef.current,
    pixelRatio: window.devicePixelRatio || 1,
    background: backgroundOf(api.element),
    debug: sink.snapshot(),
    config,
  });

  const snapshot = async () => {
    const api = canvasRef.current;
    const sink = api?.getDebug();
    if (!api || !sink || !debug) return;
    const prepared = debugSnapshotArgs(snapshotArgs(api, sink, debug));
    setFailure(null);
    try {
      await warmRender({ render: prepared });
      // Read again so the camera, scene, and overlay come from the same moment.
      const config = debugRef.current;
      if (!live.current || !config) return;
      const args = snapshotArgs(api, sink, config);
      const png = await rasterToPng(renderDebugSnapshot(args));
      if (live.current) setShot({ url: URL.createObjectURL(png), size: args.size });
    } catch (err) {
      if (live.current) setFailure(`Snapshot failed: ${String(err)}`);
    } finally {
      prepared.release();
    }
  };

  return (
    <div className="ckd-demo">
      <div className="ckd-toolbar">
        <SegmentedBar
          mode="multiple"
          items={FEATURES.map((f) => ({ value: f.key, label: f.label, tooltip: f.help }))}
          value={FEATURES.filter((f) => enabled[f.key]).map((f) => f.key)}
          onChange={(on) => setEnabled({ ...NONE, ...Object.fromEntries(on.map((k) => [k, true])) })}
          aria-label="Debug overlays"
          size="sm"
          sweep
        />
        <Button onClick={allOn}>all on</Button>
        <Button onClick={allOff}>all off</Button>
        <Button onClick={snapshot} disabled={!debug}>snapshot</Button>
        {failure && <span role="alert">{failure}</span>}
      </div>
      <DemoStage width={W} height={H}>
        <SceneCanvas features={[presets.view, presets.pick, presets.move, presets.transform]}
          ref={canvasRef}
          className="ckd-canvas"
          onResize={setSize}
          scene={scene}
          snap={SNAP}
          debug={debug}
        />
      </DemoStage>
      <p className="ckd-hint ckd-prose">
        Click a box to select; drag the body to move or a corner to resize, both
        snapping to a 20px grid; wheel to pan and Cmd/Ctrl+wheel to zoom. Toggle features
        above to layer in the kit's view of the scene. Hover any chip for a one-line
        description of what it shows. Snapshot rasterizes the scene and the overlay
        into one PNG, below.
      </p>
      {shot && (
        <a href={shot.url} download="weasel-debug-snapshot.png">
          <img src={shot.url} width={shot.size.width} height={shot.size.height} alt="Debug snapshot of the canvas above" />
        </a>
      )}
    </div>
  );
}
