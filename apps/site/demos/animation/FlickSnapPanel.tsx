import { useEffect, useMemo, useRef } from 'react';
import { solid, type Fill } from '@weasel-js/paint';
import { asNodeId, SceneCanvas, WeaselProvider, useScene, useVelocityTracker } from '@weasel-js/core';
import { createGridLayer } from '@weasel-js/guides';
import type { Dims } from '@weasel-js/core';
import type { Animator } from '@weasel-js/animator';
import { DemoStage } from '../DemoStage';
import { move, pick } from '@weasel-js/editing/presets';
import { FLICK_BLOCK, FLICK_GRID, createFlick } from './flickToGrid';

const FLICK_W = 600, FLICK_H = 160;
const FLICK_GRID_LAYER = createGridLayer({ spacing: FLICK_GRID });
const BLOCK = asNodeId('block');

export function FlickSnapPanel({ animator }: { animator: Animator }) {
  const scene = useScene<{ fill: Fill }, 'default'>({
    systemLayers: [{ id: 'default' }],
    initial: [{
      id: BLOCK,
      kind: 'mark',
      layer: 'default',
      pose: { x: 60, y: 60, width: FLICK_BLOCK, height: FLICK_BLOCK },
      data: { fill: { paint: solid('#7fb069') } },
    }],
  });
  const tracker = useVelocityTracker();
  const size = useRef<Dims>({ width: FLICK_W, height: FLICK_H });
  const flick = useMemo(() => createFlick({ animator, tracker, area: () => size.current }), [animator, tracker]);
  useEffect(() => () => flick.stop(), [flick]);
  const onResize = (next: Dims): void => {
    // A collapsed stage has nowhere to hold the block; it keeps its place for the size that comes back.
    if (!(next.width > 0 && next.height > 0)) return;
    size.current = next;
    const node = scene.get(BLOCK);
    // A resize is not an edit, so moving the block back onto the stage records nothing.
    flick.resized(node && { pose: node.pose, place: (pose) => scene.untracked(() => scene.setPose(BLOCK, pose)) });
  };

  // The demo site mounts one provider set at its root; isolated so this canvas
  // and the card canvas each keep their own selection.
  return (
    <WeaselProvider isolate>
      <DemoStage width={FLICK_W} height={FLICK_H}>
        <SceneCanvas
          className="ckd-canvas"
          features={[pick, move]}
          onResize={onResize}
          scene={scene}
          selectTool={{ move: { behaviors: [flick.behavior] } }}
          layers={{ grid: { layer: FLICK_GRID_LAYER } }}
        />
      </DemoStage>
    </WeaselProvider>
  );
}

