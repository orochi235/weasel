import { SceneCanvas, useScene } from '@weasel-js/core';
import { arrange, move, pick, transform } from '@weasel-js/editing/presets';
import { key } from '@weasel-js/gestures';
import { createKeymapContribution } from '@weasel-js/routing';
import { KeymapHint } from '@weasel-js/ui/components/KeymapHint';
import { DemoStage } from './DemoStage';
import s from './KeymapDemo.module.css';

const RECTS = [
  { id: 'a', x: 40,  y: 40,  width: 70, height: 50, fill: { paint: { color: '#7fb069' } } },
  { id: 'b', x: 170, y: 100, width: 50, height: 70, fill: { paint: { color: '#d4a574' } } },
  { id: 'c', x: 270, y: 170, width: 90, height: 60, fill: { paint: { color: '#a48bd4' } } },
];

const ARRANGE = createKeymapContribution({
  id: 'arrange',
  label: 'Arrange',
  leader: key('Mod+K'),
  bindings: [
    { spec: key('L'), actionId: 'align.left' },
    { spec: key('T'), actionId: 'align.top' },
    { spec: key('H'), actionId: 'flip', opts: { params: { axis: 'x', pivot: 'union' } } },
    { spec: key('V'), actionId: 'flip', opts: { params: { axis: 'y', pivot: 'union' } } },
    { spec: { kind: 'click' }, actionId: 'align.left', opts: { params: { to: 'pointer' } } },
  ],
});

export function KeymapDemo() {
  const scene = useScene({ items: RECTS });
  return (
    <DemoStage width={420} height={300}>
      <SceneCanvas
        className="ckd-canvas"
        scene={scene}
        features={[pick, move, transform, arrange]}
        ambient={ARRANGE}
        claimKeys
        selection={{ mode: 'multiple', initial: RECTS.map((r) => r.id) }}
      >
        <KeymapHint className={s.hint} />
      </SceneCanvas>
    </DemoStage>
  );
}
