import { useMemo, useState } from 'react';
import { applyDiagramEdit, DiagramView, diagramScene, type DiagramData } from '@weasel-js/diagram';
import { FONT, PORTS, connected, useDiagramTheme } from './diagram/shared';
import { DemoStage } from './DemoStage';

const NODES: DiagramData['nodes'] = [
  { id: 'start', at: { x: 40, y: 40 }, width: 150, height: 56, outline: 'stadium', lines: ['start'] },
  { id: 'check', at: { x: 250, y: 30 }, width: 170, height: 90, outline: 'diamond', lines: ['ready?'] },
  {
    id: 'scale',
    at: { x: 60, y: 180 },
    width: 150,
    rows: [
      { kind: 'label', text: 'scale', style: { bold: true } },
      { kind: 'ports', left: [{ id: 'in', label: 'in' }], right: [{ id: 'out', label: 'out' }], height: 24 },
      { kind: 'ports', left: [{ id: 'by', label: 'by' }], height: 24 },
      { kind: 'field', label: 'mode', value: 'bilinear' },
    ],
  },
  { id: 'load', at: { x: 300, y: 200 }, width: 170, height: 50, outline: 'parallelogram', lines: ['read frame'], portLabels: { s: 'pixels' } },
];

export function DiagramNodesDemo() {
  const theme = useDiagramTheme();
  const [data, setData] = useState<DiagramData>({ nodes: NODES, edges: [] });
  const specs = useMemo(() => diagramScene(data, { layout: 'none', font: FONT, ...theme }), [data, theme]);
  // The data owns the diagram: a drag and a connect each report a change, and the view shows it once the data holds it.
  return (
    <DemoStage width={640} height={360}>
      <DiagramView
        specs={specs}
        className="ckd-canvas"
        portOptions={PORTS}
        onEdit={(edit) => setData((d) => applyDiagramEdit(d, edit))}
        onConnect={(edge) => setData((d) => ({ ...d, edges: connected(d.edges, edge) }))}
      />
    </DemoStage>
  );
}
