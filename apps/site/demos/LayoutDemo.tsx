import { useState, useSyncExternalStore } from 'react';
import { useAnimator } from '@weasel-js/animator/react';
import { asNodeId, loadScene, SceneCanvas, useAnimatedReflow } from '@weasel-js/core';
import { useDepSource } from '@weasel-js/routing/react';
import type { RectPose, Scene, SerializedScene } from '@weasel-js/core';
import { move, pick } from '@weasel-js/editing/presets';
import { freeform, snapPoint, tileGrid } from '@weasel-js/guides';
import { solid, type Fill, type Stroke } from '@weasel-js/paint';
import { Button } from '@weasel-js/ui/components/Button';
import { Checkbox } from '@weasel-js/ui/components/Checkbox';
import sceneJson from './data/layout.scene.json';
import { DemoStage } from './DemoStage';
import s from './LayoutDemo.module.css';

type Data = { fill: Fill; stroke?: Stroke };

/** Each container in the JSON names one of these as its `layoutKey`. */
const LAYOUTS = {
  freeform: freeform<RectPose>(),
  tileGrid: tileGrid<RectPose>({ cols: 2, rows: 2 }),
  snapPoint: snapPoint<RectPose>({ pattern: 'corners' }),
};
const G = asNodeId('G');
const TILE_COLORS = ['#f5e3a3', '#e3a3f5', '#a3e3f5'];

/** The containers are marks, so a drop lands in one only because this says it may. */
function LayoutsTakeDrops({ scene }: { scene: Scene<Data, 'default', RectPose> }): null {
  useDepSource('canDropInto', () => (parent) => scene.layoutOf(asNodeId(parent)) != null);
  return null;
}

export function LayoutDemo() {
  const [scene] = useState(() =>
    loadScene(sceneJson as unknown as SerializedScene<Data, 'default', RectPose>, { registry: { layout: LAYOUTS } }),
  );
  useSyncExternalStore(scene.subscribe, scene.getVersion, scene.getVersion);

  const [animate, setAnimate] = useState(true);
  const animator = useAnimator();
  // `{}` takes the defaults: a 200 ms glide, and none for a reader who asked for reduced motion.
  const reflow = useAnimatedReflow(scene, animator, animate && {});

  const tiles = scene.childrenOf(G).length;
  const addTile = () => {
    scene.add({
      kind: 'mark',
      layer: 'default',
      parent: G,
      // In G's frame: its bottom-right corner, from which the grid places it.
      pose: { x: 150, y: 150, width: 30, height: 30 },
      data: { fill: { paint: solid(TILE_COLORS[tiles % TILE_COLORS.length]) } },
    });
  };

  return (
    <div className="ckd-demo">
      <div className={s.names}>
        {Object.keys(LAYOUTS).map((name) => <code key={name}>{name}</code>)}
      </div>
      <DemoStage width={620} height={260}>
        <SceneCanvas className="ckd-canvas" features={[pick, move]} scene={scene} reflowTransition={reflow}>
          <LayoutsTakeDrops scene={scene} />
        </SceneCanvas>
      </DemoStage>
      <div className="ckd-toolbar">
        <Button onClick={addTile} disabled={tiles >= 4}>add tile</Button>
        <Checkbox isSelected={animate} onChange={setAnimate}>animate reflow</Checkbox>
      </div>
    </div>
  );
}
