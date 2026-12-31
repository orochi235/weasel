import { useMemo, useState } from 'react';
import {
  applyDiagramEdit, DiagramView, diagramScene, dragItemProps,
  type CanConnect, type CanDropItem, type CanReparent, type DataNode, type DiagramData, type DropVerdict, type ItemDrop,
} from '@weasel-js/diagram';
import { FONT, connected, useDiagramTheme } from './diagram/shared';
import { DemoStage } from './DemoStage';
import s from './DiagramDropDemo.module.css';

const PALETTE = ['step', 'note'] as const;
type Kind = (typeof PALETTE)[number];

const step = (id: string, x = 0, y = 0): DataNode => ({ id, lines: [id], width: 80, height: 40, at: { x, y } });

const rowOf = (data: DiagramData) => data.containers!.find((c) => c.id === 'row')!.members!;

/** `data` with `row` as the row's steps, standing in that order in a box as wide as they need. */
function withRow(data: DiagramData, row: readonly string[]): DiagramData {
  return {
    ...data,
    nodes: data.nodes.map((n) => (row.includes(n.id) ? { ...n, at: { x: 60 + 100 * row.indexOf(n.id), y: 84 } } : n)),
    containers: [
      { id: 'row', role: 'container', label: 'Row', reorder: 'x', members: row, box: { x: 40, y: 40, width: 20 + 100 * Math.max(1, row.length), height: 100 } },
      ...data.containers!.filter((c) => c.id !== 'row'),
    ],
  };
}

const START = withRow({
  nodes: [step('decode'), step('filter'), step('mix'), step('source', 340, 260), step('kept', 70, 270)],
  edges: [{ from: 'decode', to: 'filter' }, { from: 'filter', to: 'mix' }],
  containers: [
    { id: 'shelf', role: 'container', label: 'Locked shelf', members: ['kept'], box: { x: 40, y: 220, width: 220, height: 120 } },
  ],
}, ['decode', 'filter', 'mix']);

const canConnect: CanConnect = (from, to) =>
  from.nodeId === to.nodeId ? false : to.nodeId === 'source' ? { refuse: 'The source takes no inputs' } : true;
/** The palette kind a node was minted from, which its id leads with; `null` for the nodes the demo starts with. */
const kindOf = (id: string): Kind | null => PALETTE.find((kind) => id.startsWith(`${kind}-`)) ?? null;
/** Whether nodes of `kinds` may go into `container`: the one rule a palette drop and a drag on the canvas share. */
const canPlace = (kinds: readonly (Kind | null)[], container: string | null): DropVerdict =>
  container === 'shelf' ? { refuse: 'The shelf is locked' }
    : container === 'row' && kinds.includes('note') ? { refuse: 'Notes stay out of the row' }
      : true;
const canReparent: CanReparent = (ids, into) => canPlace(ids.map(kindOf), into);
const canDropItem: CanDropItem = (item, t) => canPlace([item as Kind], t.container);

let made = 0;

export function DiagramDropDemo() {
  const theme = useDiagramTheme();
  const [data, setData] = useState(START);
  const specs = useMemo(() => diagramScene(data, { font: FONT, layout: 'none', ...theme }), [data, theme]);
  const onDropItem = ({ item, container, index, at }: ItemDrop) => {
    const node = step(`${item as Kind}-${++made}`, at.x - 40, at.y - 20);
    setData((was) => {
      const next = { ...was, nodes: [...was.nodes, node] };
      if (container !== 'row') return next;
      const row = [...rowOf(was)];
      row.splice(index ?? row.length, 0, node.id);
      return withRow(next, row);
    });
  };
  return (
    <div className={s.demo}>
      <ul className={s.palette} aria-label="Palette">
        {PALETTE.map((kind) => <li key={kind} className={s.item} {...dragItemProps(kind)}>{kind}</li>)}
      </ul>
      <DemoStage width={640} height={380}>
        <DiagramView
          specs={specs} router="avoid" className="ckd-canvas" connectBodies
          onConnect={(edge) => setData((was) => ({ ...was, edges: connected(was.edges, edge) }))} canConnect={canConnect}
          // A step dragged out of the row stands where it was left; one dragged in joins the row's end.
          onMove={(moves, routes) => setData((was) => {
            const next = applyDiagramEdit(was, { moves, routes, containers: [] });
            return withRow(next, rowOf(next));
          })}
          canReparent={canReparent}
          onReorder={({ order }) => setData((was) => withRow(was, order))}
          onDropItem={onDropItem} canDropItem={canDropItem}
        />
      </DemoStage>
    </div>
  );
}
