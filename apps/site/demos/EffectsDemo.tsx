import { useState } from 'react';
import { SceneCanvas, useScene, type RenderLayer } from '@weasel-js/core';
import { move, pick } from '@weasel-js/editing/presets';
import { solid, type Fill } from '@weasel-js/paint';
import { blur, vignette, type DrawCommand } from '@weasel-js/renderer';
import { Checkbox } from '@weasel-js/ui/components/Checkbox';
import { Field } from '@weasel-js/ui/components/Field';
import { InlineRange } from '@weasel-js/ui/components/InlineRange';
import { DemoStage } from './DemoStage';
import s from './EffectsDemo.module.css';

const TILES: { id: string; x: number; y: number; width: number; height: number; fill: Fill }[] = [
  { id: 'red', x: 40, y: 40, width: 120, height: 120, fill: { paint: solid('#ee5a4a') } },
  { id: 'green', x: 180, y: 90, width: 160, height: 160, fill: { paint: solid('#5ad07f') } },
  { id: 'blue', x: 360, y: 40, width: 110, height: 220, fill: { paint: solid('#4f7fff') } },
  { id: 'yellow', x: 490, y: 120, width: 180, height: 110, fill: { paint: solid('#f2c14e') } },
  { id: 'purple', x: 120, y: 230, width: 200, height: 90, fill: { paint: solid('#b46ad0') } },
];

const rule = (x: number, y: number, width: number, height: number): DrawCommand => ({
  kind: 'path',
  path: { kind: 'rect', x, y, width, height },
  fill: { paint: { color: '#ffffff' } },
});

/** Corner brackets and a crosshair, one pixel thick, which is what a blur would destroy first. */
const HUD: RenderLayer<unknown> = {
  id: 'effects-hud',
  label: 'HUD',
  space: 'screen',
  draw: (_data, _view, { width, height }) => {
    const left = 20, top = 20, right = width - 20, bottom = height - 20, arm = 26;
    return [
      rule(left, top, arm, 1), rule(left, top, 1, arm),
      rule(right - arm, top, arm, 1), rule(right - 1, top, 1, arm),
      rule(left, bottom - 1, arm, 1), rule(left, bottom - arm, 1, arm),
      rule(right - arm, bottom - 1, arm, 1), rule(right - 1, bottom - arm, 1, arm),
      rule(width / 2 - 12, height / 2, 25, 1), rule(width / 2, height / 2 - 12, 1, 25),
    ];
  },
};

export function EffectsDemo() {
  const scene = useScene({ items: TILES });
  const [radius, setRadius] = useState(6);
  const [vignetted, setVignetted] = useState(true);

  return (
    <div className="ckd-demo">
      <DemoStage width={720} height={360}>
        <SceneCanvas
          className="ckd-canvas"
          features={[pick, move]}
          scene={scene}
          layers={{ hud: { layer: HUD, after: 'scene' } }}
          layerGroups={[{
            id: 'world',
            layers: ['scene'],
            effects: [...blur({ radius }), ...(vignetted ? vignette({ amount: 0.7 }) : [])],
          }]}
        />
      </DemoStage>
      <div className="ckd-controls">
        <Field orientation="row" className="ckd-control" label="Blur radius" output={<span className={s.readout}>{radius}</span>}>
          <InlineRange
            min={0}
            max={24}
            step={1}
            value={radius}
            onChange={(e) => setRadius(Number(e.target.value))}
          />
        </Field>
        <Checkbox isSelected={vignetted} onChange={setVignetted}>Vignette</Checkbox>
      </div>
    </div>
  );
}
