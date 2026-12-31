import { useEffect, useRef, useState } from 'react';
import { after } from '@weasel-js/registry';
import { solid, type Fill } from '@weasel-js/paint';
import {
  SceneCanvas, asNodeId, useScene, useSceneStream, type RectPose, type SceneCell, type SceneSource,
} from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import * as presets from '@weasel-js/editing/presets';
import { DemoStage } from './DemoStage';
import s from './StreamingDemo.module.css';

const W = 640, H = 400;
const CELL = 200;
const START: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const DIMS = { width: W, height: H };

type Data = { fill: Fill };

/** The same color for a cell every time it loads: the world is made on request, never stored. */
const hue = (x: number, y: number) => ((x * 73856093) ^ (y * 19349663)) % 360;

/** An endless world, 36 rects a cell, each cell arriving 80 ms after it is asked for, as from a server. */
export const WORLD: SceneSource<Data, 'main', RectPose> = {
  cellSize: CELL,
  load: (cell: SceneCell, signal: AbortSignal) => new Promise((resolve) => {
    if (signal.aborted) return resolve([]);
    const onAbort = () => { cancel(); resolve([]); };
    const cancel = after(80, () => {
      signal.removeEventListener('abort', onAbort);
      const out: Awaited<ReturnType<SceneSource<Data, 'main', RectPose>['load']>>[number][] = [];
      for (let i = 0; i < 36; i++) {
        out.push({
          id: asNodeId(`n${cell.x}_${cell.y}_${i}`), kind: 'mark', layer: 'main',
          pose: { x: cell.box[0] + (i % 6) * 33 + 4, y: cell.box[1] + Math.floor(i / 6) * 33 + 4, width: 25, height: 25 },
          data: { fill: { paint: solid(`hsl(${(hue(cell.x, cell.y) + i * 3 + 360) % 360} 55% 60%)`) } },
        });
      }
      resolve(out);
    });
    signal.addEventListener('abort', onAbort, { once: true });
  }),
};

export function StreamingDemo() {
  const scene = useScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const stream = useSceneStream(scene, WORLD, { maxCells: 64 });
  // The stream says when its counts have settled, a cell with no nodes included; the scene would say it early.
  const [, setSeen] = useState(0);
  useEffect(() => stream.subscribe(() => setSeen((n) => n + 1)), [stream]);
  const view = useRef(START);
  const dims = useRef(DIMS);
  useEffect(() => { stream.update(view.current, dims.current); }, [stream]);
  const stats = stream.stats();
  return (
    <div className="ckd-demo">
      <div className="ckd-toolbar">
        <span className="ckd-toolbar-note">Drag or scroll to travel.</span>
        <span className={`ckd-readout ${s.stats}`}>
          {String(stats.cells).padStart(3)} cells · {String(scene.nodes.size).padStart(5)} nodes · undo {scene.historyEntries().length}
        </span>
      </div>
      <DemoStage width={W} height={H}>
        <SceneCanvas
          className="ckd-canvas" scene={scene} selectable={false}
          features={[presets.view]} defaultView={START}
          onViewChange={(v) => { view.current = v; stream.update(v, dims.current); }}
          onResize={(size) => { dims.current = size; stream.update(view.current, size); }}
        />
      </DemoStage>
      <p className="ckd-hint">
        The world never ends and is never held whole: a source answers each 200-unit cell when the view
        nears it, nearest first, four at a time, and the cells the view has left are dropped once more
        than 64 are held. Cells land outside undo history, so the readout&apos;s undo count stays at 0 however
        far you travel, and the visibility index hears of each node that lands or leaves rather than
        building again.
      </p>
    </div>
  );
}
