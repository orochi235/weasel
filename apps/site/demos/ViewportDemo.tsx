import { useMemo, useState } from 'react';
import { asNodeId, SceneCanvas, useScene } from '@weasel-js/core';
import { view } from '@weasel-js/core/presets';
import { solid } from '@weasel-js/paint';
import { createTextPreset, type TextNodeData } from '@weasel-js/text-tools';
import { useColorHex } from '@weasel-js/theme/react';
import { Checkbox } from '@weasel-js/ui/components/Checkbox';
import { Field } from '@weasel-js/ui/components/Field';
import { SegmentedBar } from '@weasel-js/ui/components/Segmented';
import { DemoStage } from './DemoStage';

const BOXES = [
  { label: 'A', x: 40, y: 40, color: '#7fb069' },
  { label: 'B', x: 220, y: 80, color: '#a48bd4' },
  { label: 'C', x: 420, y: 30, color: '#e8a87c' },
  { label: 'D', x: 80, y: 220, color: '#5ba3c9' },
  { label: 'E', x: 320, y: 260, color: '#d4c4a8' },
  { label: 'F', x: 560, y: 200, color: '#e07b7b' },
  { label: 'G', x: 160, y: 380, color: '#f0d080' },
  { label: 'H', x: 480, y: 380, color: '#7fb069' },
].map(({ label, x, y, color }) => ({
  id: asNodeId(label),
  kind: 'mark' as const,
  layer: 'scene' as const,
  pose: { x, y, width: 100, height: 70 },
  data: {
    text: label,
    // Sized in screen pixels, so it reads the same at every zoom.
    style: { fontSize: { px: 14 }, align: 'center' as const },
    verticalAlign: 'center' as const,
    fill: { paint: solid('#1a130d') },
    background: { paint: solid(color) },
    edge: { width: 1.5, shade: 0.15 },
  },
}));

const TEXT = createTextPreset({ editor: false });

const BOUNDARIES = (['none', 'stop', 'bounce', 'spring'] as const).map((b) => ({ value: b, label: b }));
type Boundary = typeof BOUNDARIES[number]['value'];
/** Where the view's top-left corner may coast to, in world units. */
const BOUNDS = { minX: -20, maxX: 300, minY: -20, maxY: 200 };

export function ViewportDemo() {
  const [inertia, setInertia] = useState(true);
  const [boundary, setBoundary] = useState<Boundary>('none');
  const colorHex = useColorHex();
  const background = colorHex({ ref: 'workspace-surface' });
  const backgroundFill = useMemo(() => (background ? { color: background } : undefined), [background]);
  const scene = useScene<TextNodeData, 'scene'>({ systemLayers: [{ id: 'scene' }], initial: BOXES });

  return (
    <div className="ckd-demo">
      <div className="ckd-toolbar">
        <Checkbox isSelected={inertia} onChange={setInertia}>inertia</Checkbox>
        <Field orientation="row" label="boundary">
          <SegmentedBar
            items={BOUNDARIES}
            disabled={!inertia}
            value={boundary}
            onChange={(b) => b && setBoundary(b)}
            size="sm"
          />
        </Field>
      </div>
      <DemoStage width={480} height={320}>
        <SceneCanvas
          scene={scene}
          backgroundFill={backgroundFill}
          features={[view, TEXT]}
          defaultActiveTool="hand"
          viewport={{
            inertia: inertia && { boundary: boundary === 'none' ? undefined : boundary, bounds: BOUNDS },
            animatedZoom: true,
          }}
        />
      </DemoStage>
    </div>
  );
}
