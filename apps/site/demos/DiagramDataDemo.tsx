import { useMemo, useState } from 'react';
import { DiagramView, diagramScene, type DiagramData } from '@weasel-js/diagram';
import { Checkbox } from '@weasel-js/ui/components/Checkbox';
import { useDiagramTheme } from './diagram/shared';
import { DemoStage } from './DemoStage';

/** `scale` is listed ahead of `color` on purpose: the layout reorders each rank to cross fewer edges. */
const DATA: DiagramData = {
  nodes: [
    { id: 'mix', lines: ['level mix', '0–1'] },
    { id: 'inv', lines: ['1 − mix'] },
    { id: 'warm', lines: ['warm', '1000 ms loop'] },
    { id: 'cool', lines: ['cool', '1000 ms loop'] },
    { id: 'scale', lines: ['scale', 'mul'] },
    { id: 'color', lines: ['color', 'hex'] },
    { id: 'pose', lines: ['pose', '32 dots'] },
  ],
  edges: [
    { from: 'mix', to: 'inv' },
    { from: 'inv', to: 'warm', label: 'weight' },
    { from: 'mix', to: 'cool', label: 'weight' },
    { from: 'warm', to: 'color' },
    { from: 'warm', to: 'scale' },
    { from: 'cool', to: 'color' },
    { from: 'cool', to: 'scale' },
    { from: 'color', to: 'pose' },
    { from: 'scale', to: 'pose' },
  ],
};
const WITH_BLUR: DiagramData = {
  nodes: [...DATA.nodes, { id: 'blur', lines: ['blur', '4 px'] }],
  edges: [...DATA.edges, { from: 'warm', to: 'blur' }, { from: 'blur', to: 'pose' }],
};

export function DiagramDataDemo() {
  const theme = useDiagramTheme();
  const [blur, setBlur] = useState(false);
  const specs = useMemo(() => diagramScene(blur ? WITH_BLUR : DATA, theme), [blur, theme]);
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <div className="ckd-demo">
      <div className="ckd-row">
        <Checkbox isSelected={blur} onChange={setBlur}>blur</Checkbox>
        <span>picked: {picked ?? 'none'}</span>
      </div>
      <DemoStage width={640} height={420}>
        <DiagramView specs={specs} selection={picked} onSelectionChange={setPicked} className="ckd-canvas" />
      </DemoStage>
    </div>
  );
}
