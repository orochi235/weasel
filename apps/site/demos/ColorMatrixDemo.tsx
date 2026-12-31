import { useState } from 'react';
import { DrawCanvas } from '@weasel-js/core';
import { lerp } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import { Field } from '@weasel-js/ui/components/Field';
import { SegmentedBar } from '@weasel-js/ui/components/Segmented';
import s from './ColorMatrixDemo.module.css';
import { DemoStage } from './DemoStage';

function hueRotate(rad: number): number[] {
  // Standard hue-rotation matrix (luminance-preserving approximation).
  const cos = Math.cos(rad), sin = Math.sin(rad);
  const lr = 0.213, lg = 0.715, lb = 0.072;
  return [
    lerp(lr, 1, cos) - sin * lr,         lg - cos * lg - sin * lg,             lb - cos * lb + sin * (1 - lb),       0, 0,
    lr - cos * lr + sin * 0.143,             lerp(lg, 1, cos) + sin * 0.140,    lb - cos * lb - sin * 0.283,          0, 0,
    lr - cos * lr - sin * (1 - lr),          lg - cos * lg + sin * lg,             lerp(lb, 1, cos) + sin * lb,       0, 0,
    0, 0, 0, 1, 0,
  ];
}

/** Four rows, one for each output channel: its share of red, green, blue, and alpha, then a constant. */
const PRESETS = {
  'Identity':       [1,0,0,0,0,  0,1,0,0,0,  0,0,1,0,0,  0,0,0,1,0],
  // Luminance grayscale (BT.601)
  'Grayscale':      [0.299,0.587,0.114,0,0,  0.299,0.587,0.114,0,0,  0.299,0.587,0.114,0,0,  0,0,0,1,0],
  'Sepia':          [0.393,0.769,0.189,0,0,  0.349,0.686,0.168,0,0,  0.272,0.534,0.131,0,0,  0,0,0,1,0],
  'Invert':         [-1,0,0,0,1,  0,-1,0,0,1,  0,0,-1,0,1,  0,0,0,1,0],
  'Hue+90°':        hueRotate(Math.PI / 2),
  'Brightness×1.5': [1.5,0,0,0,0,  0,1.5,0,0,0,  0,0,1.5,0,0,  0,0,0,1,0],
};
type PresetName = keyof typeof PRESETS;
const PRESET_ITEMS = (Object.keys(PRESETS) as PresetName[]).map((name) => ({ value: name, label: name }));

type GroupId = 'outer' | 'middle' | 'inner';
const GROUPS: GroupId[] = ['outer', 'middle', 'inner'];
/** Where each group's copy of the palette sits. */
const OFFSET_X: Record<GroupId, number> = { outer: 0, middle: 240, inner: 480 };

const drawPalette = (offsetX: number): DrawCommand[] => ['#ee5a4a', '#5ad07f', '#4f7fff'].map((color, i) => ({
  kind: 'path',
  path: { kind: 'rect', x: offsetX + 8 + i * 50, y: 38, width: 44, height: 44 },
  fill: { paint: { color } },
}));

/** Each group holds a palette of its own and the next group in, whose colors go through this matrix too. */
function stack(presets: Record<GroupId, PresetName>, depth = 0): DrawCommand[] {
  const id = GROUPS[depth];
  if (!id) return [];
  return [{
    kind: 'group',
    colorMatrix: PRESETS[presets[id]],
    children: [...drawPalette(OFFSET_X[id]), ...stack(presets, depth + 1)],
  }];
}

export function ColorMatrixDemo() {
  const [presets, setPresets] = useState<Record<GroupId, PresetName>>({ outer: 'Identity', middle: 'Sepia', inner: 'Hue+90°' });

  return (
    <div className="ckd-demo">
      <DemoStage width={720} height={360}>
        <DrawCanvas className="ckd-canvas" draw={stack(presets)} />
      </DemoStage>
      <div className={s.rows}>
        {GROUPS.map((id) => (
          <Field key={id} label={<strong className={s.label}>{id}</strong>}>
            <SegmentedBar
              items={PRESET_ITEMS}
              value={presets[id]}
              onChange={(p) => p && setPresets((was) => ({ ...was, [id]: p }))}
              size="sm"
            />
          </Field>
        ))}
      </div>
    </div>
  );
}
