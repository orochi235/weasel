import { useMemo, useState } from 'react';
import { DiagramView, diagramScene } from '@weasel-js/diagram';
import { pref, type PrefCondition } from '@weasel-js/prefs';
import { PrefConditionEditor } from '@weasel-js/prefs-editor';
import { prefConditionFlow } from '@weasel-js/prefs/edit';
import { FONT, useDiagramTheme } from './diagram/shared';
import s from './PrefConditionDiagramDemo.module.css';
import { DemoStage } from './DemoStage';

const SCHEMA = pref.group('Preferences', {
  canvas: pref.group('Canvas', {
    showGrid: pref.boolean('Show grid', true),
    gridSize: pref.number('Grid size', 8, { min: 1 }),
    units: pref.enum('Units', 'px', [
      { value: 'px', label: 'Pixels' }, { value: 'mm', label: 'Millimeters' }, { value: 'in', label: 'Inches' },
    ]),
    author: pref.string('Author', ''),
  }),
});

const START: PrefCondition = {
  all: [
    { path: 'canvas.showGrid', is: true },
    { any: [
      { path: 'canvas.units', is: 'mm' },
      { path: 'canvas.gridSize', atLeast: 2, below: 64 },
    ] },
    { not: { path: 'canvas.author' } },
  ],
};

export function PrefConditionDiagramDemo() {
  const theme = useDiagramTheme();
  const [condition, setCondition] = useState<PrefCondition | undefined>(START);
  const specs = useMemo(() => {
    const flow = prefConditionFlow(condition, SCHEMA, { holds: 'shown' });
    return diagramScene(flow, { font: FONT, layoutOptions: { direction: 'right' }, ...theme });
  }, [condition, theme]);
  return (
    <div className={s.demo}>
      <PrefConditionEditor aria-label="Shown if" schema={SCHEMA} value={condition} onChange={setCondition} />
      <DemoStage width={640} height={260}>
        <DiagramView specs={specs} className="ckd-canvas" />
      </DemoStage>
    </div>
  );
}
