import { useMemo, useRef, useState } from 'react';
import { applyDiagramEdit, DiagramView, diagramScene, type DiagramData, type DiagramViewApi } from '@weasel-js/diagram';
import { Button } from '@weasel-js/ui/components/Button';
import { FONT, useDiagramTheme } from './diagram/shared';
import { DemoStage } from './DemoStage';

/** A hub between two loops, so a drag on one side visibly reaches the other. */
const NETWORK: DiagramData = {
  nodes: ([
    ['hub', 300, 160], ['api', 150, 70], ['db', 150, 250], ['auth', 60, 160],
    ['ui', 460, 70], ['cdn', 520, 160], ['log', 460, 250],
  ] as const).map(([id, x, y]) => ({ id, at: { x, y }, width: 96, height: 32, lines: [id] })),
  edges: [
    { from: 'hub', to: 'api' }, { from: 'hub', to: 'db' }, { from: 'hub', to: 'ui' }, { from: 'hub', to: 'log' },
    { from: 'api', to: 'auth' }, { from: 'db', to: 'auth' }, { from: 'ui', to: 'cdn' }, { from: 'log', to: 'cdn' },
  ],
};
// Sized for this stage rather than for a page.
const FORCE = { linkDistance: 90, charge: -900, gravity: 0.06, padding: 14 };
const UNDIRECTED = () => ({ stroke: '#7ba7c7', width: 2, markerEnd: null });

export function DiagramLiveDemo() {
  const theme = useDiagramTheme();
  const [data, setData] = useState(NETWORK);
  const specs = useMemo(
    () => diagramScene(data, { layout: 'none', font: FONT, edgeStyle: UNDIRECTED, ...theme }),
    [data, theme],
  );
  const view = useRef<DiagramViewApi>(null);
  const [running, setRunning] = useState(false);
  return (
    <div className="ckd-demo">
      <div className="ckd-row">
        <Button
          onClick={() => {
            if (running) {
              view.current?.live.stop();
              return;
            }
            view.current?.layout('force');
            setRunning(true);
          }}
        >
          {running ? 'Settle now' : 'Relax'}
        </Button>
      </div>
      <DemoStage width={640} height={360}>
        <DiagramView
          ref={view}
          specs={specs}
          className="ckd-canvas"
          live={{ force: FORCE, onSettle: () => setRunning(false) }}
          onEdit={(edit) => setData((d) => applyDiagramEdit(d, edit, { pin: false }))}
        />
      </DemoStage>
    </div>
  );
}
