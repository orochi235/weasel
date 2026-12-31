import { useEffect, useRef, useState } from 'react';
import { asNodeId, HOME_VIEW, SceneCanvas, useScene, useSceneStream, type RectPose, type SceneSource } from '@weasel-js/core';
import { view } from '@weasel-js/core/presets';
import { solid, type Fill } from '@weasel-js/paint';
import { after } from '@weasel-js/registry';
import num from '@weasel-js/theme/numeric.module.css';
import { DemoStage } from './DemoStage';

type Data = { fill: Fill };

/** The same color for a cell every time it loads: the world is made on request, never stored. */
const hue = (x: number, y: number) => (((x * 73856093) ^ (y * 19349663)) % 360) + 360;

/** An endless world, 36 rects a cell, each cell arriving 80 ms after it is asked for, as from a server. */
export const WORLD: SceneSource<Data, 'main', RectPose> = {
  cellSize: 200,
  load: (cell, signal) => new Promise((resolve) => {
    if (signal.aborted) return resolve([]);
    const onAbort = () => { cancel(); resolve([]); };
    const cancel = after(80, () => {
      signal.removeEventListener('abort', onAbort);
      resolve(Array.from({ length: 36 }, (_, i) => ({
        id: asNodeId(`n${cell.x}_${cell.y}_${i}`),
        kind: 'mark' as const,
        layer: 'main' as const,
        pose: { x: cell.box[0] + (i % 6) * 33 + 4, y: cell.box[1] + Math.floor(i / 6) * 33 + 4, width: 25, height: 25 },
        data: { fill: { paint: solid(`hsl(${(hue(cell.x, cell.y) + i * 3) % 360} 55% 60%)`) } },
      })));
    });
    signal.addEventListener('abort', onAbort, { once: true });
  }),
};

export function StreamingDemo() {
  const scene = useScene<Data, 'main'>({ systemLayers: [{ id: 'main' }] });
  const stream = useSceneStream(scene, WORLD, { maxCells: 64 });
  const [held, setHeld] = useState(() => stream.stats());
  useEffect(() => stream.subscribe(() => setHeld(stream.stats())), [stream]);
  const at = useRef({ view: HOME_VIEW, size: { width: 0, height: 0 } });
  const follow = (moved: Partial<typeof at.current>) => {
    at.current = { ...at.current, ...moved };
    stream.update(at.current.view, at.current.size);
  };
  return (
    <div className="ckd-demo">
      <div className={`ckd-readout ${num.numeric}`}>
        {held.cells} cells, {held.nodes} nodes, {scene.historyEntries().length} undo entries
      </div>
      <DemoStage width={640} height={400}>
        <SceneCanvas
          className="ckd-canvas"
          scene={scene}
          features={[view]}
          defaultActiveTool="hand"
          viewport={{ inertia: true }}
          onViewChange={(next) => follow({ view: next })}
          onResize={(size) => follow({ size })}
        />
      </DemoStage>
    </div>
  );
}
