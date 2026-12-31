import type { CSSProperties } from 'react';
import { SceneCanvas, useScene } from '@weasel-js/core';
import { useSelection } from '@weasel-js/editing';
import { pick } from '@weasel-js/editing/presets';
import { solid } from '@weasel-js/paint';
import { useSceneLayerList } from '@weasel-js/ui-canvas/components/SceneLayerList';
import { LayerList } from '@weasel-js/ui/components/LayerList';
import { DemoStage } from './DemoStage';
import s from './LayerListDemo.module.css';

const rect = (id: string, x: number, y: number, color: string) =>
  ({ id, x, y, width: 110, height: 100, fill: { paint: solid(color) } });

// Each overlaps the next, so their order shows.
const RECTS = [
  rect('a', 40, 45, '#7fb069'),
  rect('b', 115, 100, '#d4a574'),
  rect('c', 190, 155, '#a48bd4'),
  rect('d', 265, 100, '#7ab8d4'),
  rect('e', 340, 45, '#d47a7a'),
];

export function LayerListDemo() {
  const scene = useScene({ items: RECTS });
  // Lifted out of the canvas because the list reads and writes it too.
  const selection = useSelection({ mode: 'multiple', scene });

  const layerList = useSceneLayerList({
    scene, selection,
    itemFor: (node) => {
      const { color } = node.data.fill.paint;
      return {
        label: color,
        leading: <span className="ckd-swatch" style={{ '--ckd-swatch': color } as CSSProperties} aria-hidden="true" />,
      };
    },
  });

  return (
    <div className={s.demo}>
      <DemoStage width={480} height={320}>
        <SceneCanvas features={[pick]} className="ckd-canvas" scene={scene} selection={selection} />
      </DemoStage>
      <LayerList {...layerList} />
    </div>
  );
}
