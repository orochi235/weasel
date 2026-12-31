import { useEffect, useMemo, useRef, useState } from 'react';
import { DiagramView, diagramScene, edgeIdOf, type DiagramData, type DiagramOverlay } from '@weasel-js/diagram';
import { Button } from '@weasel-js/ui/components/Button';
import { FONT, useDiagramTheme } from './diagram/shared';
import { DemoStage } from './DemoStage';

const START: DiagramData = {
  nodes: [{ id: 'source', lines: ['source'] }, { id: 'sink', lines: ['sink'] }],
  edges: [{ from: 'source', to: 'sink' }],
};

/** The edge `edgeId` names in `data`, split by a new node `id` standing on it;
 *  `data` itself when no edge has that id, as after the edge was split already. */
export function insertOn(data: DiagramData, edgeId: string, id: string): DiagramData {
  const edge = data.edges.find((e) => edgeIdOf(e) === edgeId);
  if (!edge) return data;
  return {
    nodes: [...data.nodes, { id, lines: [id] }],
    edges: [...data.edges.filter((e) => e !== edge), { from: edge.from, to: id }, { from: id, to: edge.to }],
  };
}

/** How long an edge's hover outlasts the pointer, long enough to reach the "+" on it. */
const LINGER_MS = 250;

/** The edge under the pointer, kept while the pointer is on its "+" (`stay`)
 *  and for `LINGER_MS` after it leaves both, then cleared. */
export function useEdgeHover() {
  const [hovered, setHovered] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const stay = () => clearTimeout(timer.current);
  const leave = () => {
    stay();
    timer.current = setTimeout(() => setHovered(null), LINGER_MS);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return {
    hovered,
    onHover: (id: string | null) => {
      if (id === null) return leave();
      stay();
      setHovered(id);
    },
    stay,
    leave,
    clear: () => { stay(); setHovered(null); },
  };
}

export function DiagramOverlaysDemo() {
  const theme = useDiagramTheme();
  const [data, setData] = useState(START);
  const [picked, setPicked] = useState<string | null>(null);
  const { hovered, onHover, stay, leave, clear } = useEdgeHover();
  const specs = useMemo(() => diagramScene(data, { font: FONT, layoutOptions: { direction: 'right' }, ...theme }), [data, theme]);
  // A hover can be a box's too, and only a wire gets a "+".
  const wire = data.edges.map(edgeIdOf).find((id) => id === hovered);

  const overlays: DiagramOverlay[] = [];
  if (wire !== undefined) {
    overlays.push({
      target: wire,
      content: (
        <span onPointerEnter={stay} onPointerLeave={leave}>
          <Button
            aria-label="Add a step"
            onClick={() => {
              setData((d) => insertOn(d, wire, `step ${d.nodes.length - 1}`));
              clear();
            }}
          >
            +
          </Button>
        </span>
      ),
    });
  }
  if (picked !== null) {
    const wires = data.edges.filter((e) => e.from === picked || e.to === picked).length;
    overlays.push({
      target: picked,
      placement: { side: 'right', align: 'start' },
      offset: 8,
      content: <div className="ckd-overlay-card">{picked}: {wires} {wires === 1 ? 'wire' : 'wires'}</div>,
    });
  }

  return (
    <DemoStage width={640} height={320}>
      <DiagramView
        specs={specs}
        className="ckd-canvas"
        pickEdges
        selection={picked}
        onSelectionChange={(id) => setPicked(id !== null && data.nodes.some((n) => n.id === id) ? id : null)}
        onHover={onHover}
        overlays={overlays}
      />
    </DemoStage>
  );
}
