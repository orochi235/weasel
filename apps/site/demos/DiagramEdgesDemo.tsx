import { useMemo, useState } from 'react';
import { applyDiagramEdit, DiagramView, diagramScene, type DiagramData } from '@weasel-js/diagram';
import { FONT, useDiagramTheme } from './diagram/shared';
import { DemoStage } from './DemoStage';

const BOX = { width: 150, height: 44 };

/** A pair of boxes per router, offset on both axes so each router's path has somewhere to turn. */
const PAIRS = [
  { router: 'straight', y: 24, at: 'start' },
  { router: 'orthogonal', y: 136, at: 'mid' },
  { router: 'bezier', y: 248, at: 'end' },
] as const;

const PAIRED: DiagramData = {
  nodes: PAIRS.flatMap(({ router, y }) => [
    { id: `${router}-from`, at: { x: 40, y }, ...BOX, lines: [router] },
    { id: `${router}-to`, at: { x: 400, y: y + 40 }, ...BOX, lines: ['to'] },
  ]),
  edges: PAIRS.map(({ router, at }) => ({
    from: `${router}-from`,
    to: `${router}-to`,
    router,
    label: at,
    labelPlacement: { at, offset: 11 },
  })),
};

export function DiagramEdgesDemo() {
  const theme = useDiagramTheme();
  const [data, setData] = useState(PAIRED);
  const specs = useMemo(() => diagramScene(data, { layout: 'none', font: FONT, ...theme }), [data, theme]);
  return (
    <DemoStage width={640} height={360}>
      <DiagramView specs={specs} className="ckd-canvas" onEdit={(edit) => setData((d) => applyDiagramEdit(d, edit))} />
    </DemoStage>
  );
}
