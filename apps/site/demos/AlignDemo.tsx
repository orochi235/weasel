import { SceneCanvas, useScene, type ActionTunings } from '@weasel-js/core';
import type { AlignParams } from '@weasel-js/editing';
import { arrange, move, pick, transform } from '@weasel-js/editing/presets';
import { key } from '@weasel-js/gestures';
import type { TunedBinding } from '@weasel-js/routing';
import { DemoStage } from './DemoStage';

const RECTS = [
  { id: 'a', x: 40,  y: 40,  width: 70, height: 50, fill: { paint: { color: '#7fb069' } } },
  { id: 'b', x: 160, y: 90,  width: 50, height: 70, fill: { paint: { color: '#d4a574' } } },
  { id: 'c', x: 260, y: 150, width: 90, height: 60, fill: { paint: { color: '#a48bd4' } } },
];

/** A letter aligns to the selection's own box, the default; with Shift, to the cursor. */
const alignKeys = (letter: string): TunedBinding<AlignParams>[] => [
  key(letter),
  { spec: key(`Shift+${letter}`), opts: { params: { to: 'pointer' } } },
];

/** The `arrange` preset brings align and flip with no keys of their own. */
const TUNE: ActionTunings = {
  'align.left': { bindings: alignKeys('L') },
  'align.top': { bindings: alignKeys('T') },
  'align.centerX': { bindings: alignKeys('C') },
  flip: { bindings: [{ spec: key('F'), opts: { params: { pivot: 'pointer' } } }] },
};

export function AlignDemo() {
  const scene = useScene({ items: RECTS });
  return (
    <DemoStage width={400} height={300}>
      <SceneCanvas
        className="ckd-canvas"
        scene={scene}
        features={[pick, move, transform, arrange]}
        tune={TUNE}
        claimKeys
        selection={{ mode: 'multiple', initial: RECTS.map((r) => r.id) }}
      />
    </DemoStage>
  );
}
