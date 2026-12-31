import { useMemo, useRef, useState } from 'react';
import {
  applyDiagramEdit, DiagramView, diagramScene, type DataCluster, type DataEdge, type DataNode, type DiagramData, type DiagramViewApi,
} from '@weasel-js/diagram';
import { Button } from '@weasel-js/ui/components/Button';
import { FONT, useDiagramTheme } from './diagram/shared';
import { DemoStage } from './DemoStage';

/** Two subsystems that feed each other at every stage, so without clusters
 *  their stages would interleave rank by rank. */
const NODES: DataNode[] = ['fetch', 'decode', 'cache', 'probe', 'score', 'report', 'clock']
  .map((id) => ({ id, lines: [id] }));
const EDGES: DataEdge[] = [
  { from: 'fetch', to: 'decode' }, { from: 'decode', to: 'cache' },
  { from: 'probe', to: 'score' }, { from: 'score', to: 'report' },
  { from: 'fetch', to: 'score' }, { from: 'probe', to: 'decode' },
  // An edge naming a cluster meets its box, and ranks against its first stage.
  { from: 'clock', to: 'ingest' },
];
const CLUSTERS: DataCluster[] = [
  { id: 'ingest', members: ['fetch', 'decode', 'cache'], label: 'ingest' },
  { id: 'health', members: ['probe', 'score', 'report'], label: 'health' },
];

/** The nodes where the layered layout puts them. Laid out once: a layout in
 *  `clusterSpecs` would run again on every drag and take the drag back. */
export const START: DataNode[] = (() => {
  const laidOut = diagramScene({ nodes: NODES, edges: EDGES, clusters: CLUSTERS }, { font: FONT });
  return NODES.map((n) => {
    const { x, y } = laidOut.find((s) => s.id === n.id)!.pose;
    return { ...n, at: { x, y } };
  });
})();

export function clusterSpecs(nodes: readonly DataNode[], edges: readonly DataEdge[] = EDGES, theme: ReturnType<typeof useDiagramTheme> = {}) {
  return diagramScene({ nodes, edges, clusters: CLUSTERS }, { layout: 'none', font: FONT, ...theme });
}

export function DiagramClustersDemo() {
  const theme = useDiagramTheme();
  const [data, setData] = useState<DiagramData>({ nodes: START, edges: EDGES });
  const specs = useMemo(() => clusterSpecs(data.nodes, data.edges, theme), [data, theme]);
  const view = useRef<DiagramViewApi>(null);
  return (
    <div className="ckd-demo">
      <div className="ckd-row">
        {(['layered', 'tree'] as const).map((name) => (
          <Button key={name} onClick={() => view.current?.layout(name)}>
            {name}
          </Button>
        ))}
      </div>
      <DemoStage width={640} height={400}>
        <DiagramView
          ref={view}
          specs={specs}
          className="ckd-canvas"
          onEdit={(edit) => setData((d) => applyDiagramEdit(d, edit, { pin: false }))}
        />
      </DemoStage>
    </div>
  );
}
