import { useMemo, useRef, useState } from 'react';
import { applyDiagramEdit, DiagramView, diagramScene, type DiagramData, type DiagramViewApi } from '@weasel-js/diagram';
import { Button } from '@weasel-js/ui/components/Button';
import { FONT, useDiagramTheme } from './diagram/shared';
import { DemoStage } from './DemoStage';

const BOX = { width: 140, height: 44 };
/** Tighter than the defaults, which are sized for a page. */
const LIVE = {
  layout: { nodeGap: 32, rankGap: 40 },
  force: { linkDistance: 80, charge: -400, gravity: 0.08, padding: 16 },
};
const CHOICES = ['layered', 'tree', 'force'] as const;

/** Scattered, and a diamond rather than a chain: only nodes that share a rank have an order for a layout to keep. */
const SCATTERED: DiagramData = {
  nodes: [
    { id: 'read', at: { x: 380, y: 40 }, ...BOX, lines: ['read'] },
    { id: 'parse', at: { x: 60, y: 150 }, ...BOX, lines: ['parse'] },
    { id: 'scale', at: { x: 420, y: 200 }, ...BOX, lines: ['scale'] },
    { id: 'write', at: { x: 150, y: 280 }, ...BOX, lines: ['write'] },
  ],
  edges: [
    { from: 'read', to: 'parse' }, { from: 'read', to: 'scale' },
    { from: 'parse', to: 'write' }, { from: 'scale', to: 'write' },
  ],
};

export function DiagramLayoutDemo() {
  const theme = useDiagramTheme();
  const [data, setData] = useState(SCATTERED);
  const specs = useMemo(() => diagramScene(data, { layout: 'none', router: 'orthogonal', font: FONT, ...theme }), [data, theme]);
  const view = useRef<DiagramViewApi>(null);
  return (
    <div className="ckd-demo">
      <div className="ckd-row">
        {CHOICES.map((name) => (
          <Button key={name} onClick={() => view.current?.layout(name)}>
            {name}
          </Button>
        ))}
      </div>
      <DemoStage width={640} height={360}>
        <DiagramView
          ref={view}
          specs={specs}
          className="ckd-canvas"
          live={LIVE}
          // Unpinned, so the next layout may move what a drag put somewhere.
          onEdit={(edit) => setData((d) => applyDiagramEdit(d, edit, { pin: false }))}
        />
      </DemoStage>
    </div>
  );
}
