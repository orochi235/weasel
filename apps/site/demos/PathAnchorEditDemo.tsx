import { pathNode, SceneCanvas, useScene } from '@weasel-js/core';
import { move, pick } from '@weasel-js/editing/presets';
import { solid } from '@weasel-js/paint';
import { paths } from '@weasel-js/path-tools/presets';
import { DemoStage } from './DemoStage';

const INITIAL = [
  pathNode('kite', 'M140 40 L220 140 L140 260 L60 140 Z', { fill: { paint: solid('#7fb069') } }),
  pathNode('wave', 'M280 200 C300 60 400 60 420 200 Z', { fill: { paint: solid('#e0a458') } }),
];

export function PathAnchorEditDemo() {
  const scene = useScene({ systemLayers: [{ id: 'default' }], initial: INITIAL });

  return (
    <DemoStage width={480} height={300}>
      <SceneCanvas
        className="ckd-canvas"
        features={[pick, move, paths]}
        scene={scene}
      />
    </DemoStage>
  );
}
