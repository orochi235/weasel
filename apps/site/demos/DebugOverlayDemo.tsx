import { useEffect, useMemo, useRef, useState } from 'react';
import {
  debugSnapshotArgs, rasterToPng, renderDebugSnapshot, SceneCanvas, useScene, warmRender,
  type DebugFeature, type SceneCanvasApi,
} from '@weasel-js/core';
import { move, pick, transform, view } from '@weasel-js/editing/presets';
import { gridSnapSource } from '@weasel-js/guides';
import { solid, type Fill } from '@weasel-js/paint';
import { useLatest } from '@weasel-js/react';
import { Button } from '@weasel-js/ui/components/Button';
import { SegmentedBar } from '@weasel-js/ui/components/Segmented';
import { DemoStage } from './DemoStage';

interface Box { id: string; x: number; y: number; width: number; height: number; fill: Fill }

const SNAP = { sources: [gridSnapSource({ spacing: 20 })] };

const BOXES: Box[] = [
  { id: 'a', x: 60, y: 60, width: 80, height: 60, fill: { paint: solid('#d4c4a8') } },
  { id: 'b', x: 220, y: 100, width: 100, height: 80, fill: { paint: solid('#a8c4d4') } },
  { id: 'c', x: 380, y: 60, width: 80, height: 60, fill: { paint: solid('#c4d4a8') } },
];

const HELP: Record<DebugFeature, string> = {
  bounds: 'The box the kit derives from each pose, which selection, marquees, and snapping read.',
  origins: 'Where each pose starts: the top-left corner of a rect.',
  hitboxes: 'Every shape a press is tested against: bodies, resize handles, and the rotation handle.',
  handles: 'Where the resize and rotate handles are.',
  snap: 'What the drag in progress could snap to. A filled dot is where it did, a ring one it passed over.',
  layers: 'Each render layer in draw order, with the space it draws in.',
  ids: 'Each node\'s id, at the top-left of its bounds.',
  fps: 'The repaint rate, then the last paint\'s CPU time and draw calls, in total and for each layer.',
  viewport: 'The last pan or zoom: an outline of what the canvas showed before it, and the world point it held still.',
};
const ALL = Object.keys(HELP) as DebugFeature[];
const ITEMS = ALL.map((value) => ({ value, label: value, tooltip: HELP[value] }));

export function DebugOverlayDemo() {
  const scene = useScene({ items: BOXES });
  const canvasRef = useRef<SceneCanvasApi>(null);
  const [on, setOn] = useState<readonly DebugFeature[]>(['bounds', 'origins']);
  const debug = useMemo(
    () => on.length > 0 && Object.fromEntries(on.map((feature) => [feature, true])) as Record<DebugFeature, boolean>,
    [on],
  );
  const latestDebug = useLatest(debug);

  const [shot, setShot] = useState<{ url: string; width: number; height: number } | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  // One object URL at a time: revoke the last when a new one replaces it or the demo unmounts.
  useEffect(() => () => { if (shot) URL.revokeObjectURL(shot.url); }, [shot]);
  const live = useRef(false);
  useEffect(() => {
    live.current = true;
    return () => { live.current = false; };
  }, []);

  /** What the canvas shows now: its view, its size, and the debug records of its last frame. */
  const shown = () => {
    const api = canvasRef.current;
    const sink = api?.getDebug();
    const config = latestDebug.current;
    if (!api || !sink || !config) return null;
    const { width, height } = api.getSurfaceRect();
    return {
      scene,
      view: api.getView(),
      size: { width, height },
      pixelRatio: window.devicePixelRatio || 1,
      // The canvas is transparent, so what is behind it is the element's CSS background.
      background: (api.element && getComputedStyle(api.element).backgroundColor) || undefined,
      debug: sink.snapshot(),
      config,
    };
  };

  const snapshot = async () => {
    const asked = shown();
    if (!asked) return;
    const prepared = debugSnapshotArgs(asked);
    setFailure(null);
    try {
      await warmRender({ render: prepared });
      // Read again after the wait, so the camera, the scene and the overlay all come from the same moment.
      const now = shown();
      if (!live.current || !now) return;
      const png = await rasterToPng(renderDebugSnapshot(now));
      if (live.current) setShot({ url: URL.createObjectURL(png), ...now.size });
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
          items={ITEMS}
          value={on}
          onChange={setOn}
          aria-label="Debug overlays"
          size="sm"
          sweep
        />
        <Button onClick={() => setOn(ALL)}>all on</Button>
        <Button onClick={() => setOn([])}>all off</Button>
        <Button onClick={snapshot} disabled={!debug}>snapshot</Button>
        {failure && <span role="alert">{failure}</span>}
      </div>
      <DemoStage width={520} height={320}>
        <SceneCanvas
          features={[view, pick, move, transform]}
          ref={canvasRef}
          className="ckd-canvas"
          scene={scene}
          snap={SNAP}
          debug={debug}
        />
      </DemoStage>
      {shot && (
        <a href={shot.url} download="weasel-debug-snapshot.png">
          <img src={shot.url} width={shot.width} height={shot.height} alt="Debug snapshot of the canvas above" />
        </a>
      )}
    </div>
  );
}
