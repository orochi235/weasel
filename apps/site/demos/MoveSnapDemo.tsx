import { asNodeId, SceneCanvas, useScene, type RectPose } from '@weasel-js/core';
import { useDepSource } from '@weasel-js/routing/react';
import { snapBackOrDelete, snapToContainer } from '@weasel-js/editing';
import { move, pick } from '@weasel-js/editing/presets';
import { rectContainsPoint } from '@weasel-js/geom';
import { solid, type Fill } from '@weasel-js/paint';
import { DemoStage } from './DemoStage';

const BINS = [
  { id: 'binA', x: 40, y: 200, width: 160, height: 90, color: '#e8efe4' },
  { id: 'binB', x: 260, y: 200, width: 160, height: 90, color: '#efe9e4' },
];
const TOKENS = [
  { id: 'fern', x: 150, y: 50, width: 40, height: 40, color: '#7fb069' },
  { id: 'poppy', x: 210, y: 50, width: 40, height: 40, color: '#d47a7a' },
  { id: 'iris', x: 270, y: 50, width: 40, height: 40, color: '#a48bd4' },
];

const BEHAVIORS = [
  // Each token has a slot of its own in either bin.
  snapToContainer<RectPose>({
    dwellMs: 250,
    findTarget: (id, x, y) => {
      const bin = BINS.find((b) => rectContainsPoint(b, x, y));
      const slot = TOKENS.findIndex((t) => t.id === id);
      return bin ? { parentId: bin.id, slotPose: { x: bin.x + 12 + slot * 48, y: bin.y + 25, width: 40, height: 40 } } : null;
    },
  }),
  snapBackOrDelete<RectPose>({ radius: 60, onFreeRelease: 'delete' }),
];

const mark = ({ id, color, ...pose }: typeof BINS[number]) =>
  ({ id: asNodeId(id), kind: 'mark' as const, layer: 'default' as const, pose, data: { fill: { paint: solid(color) } } });

/** The bins are marks, which take a drop only where this dep says so. */
function BinsTakeDrops(): null {
  useDepSource('canDropInto', () => (parent) => BINS.some((b) => b.id === parent));
  return null;
}

export function MoveSnapDemo() {
  const scene = useScene<{ fill: Fill }, 'default'>({
    systemLayers: [{ id: 'default' }],
    // `findTarget` knows the bins by their starting places, so they stay put.
    initial: [...BINS.map((b) => ({ ...mark(b), pickable: false })), ...TOKENS.map(mark)],
  });

  return (
    <DemoStage width={460} height={320}>
      <SceneCanvas
        className="ckd-canvas"
        features={[pick, move]}
        scene={scene}
        selectTool={{ move: { behaviors: BEHAVIORS } }}
      >
        <BinsTakeDrops />
      </SceneCanvas>
    </DemoStage>
  );
}
