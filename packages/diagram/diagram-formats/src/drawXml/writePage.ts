/** One page of a document as a draw-style `<diagram>`: its shapes, regions, and groups as nested cells, then its edges. */
import { IDENTITY_POSE_COMPOSITION, pageName } from '@weasel-js/core';
import type { Vec2 } from '@weasel-js/core/math';
import { unionRects, type Rect } from '@weasel-js/geom';
import { freshId } from '@weasel-js/registry';
import {
  diagramScene, type ContainerHeader, type DataContainer, type DataNode, type DiagramData, type DiagramTheme,
} from '@weasel-js/diagram';
import type { GraphPage } from '../document';
import { laidOutPage, needsLayout } from '../pageLayout';
import { pageLosses } from '../graphWrite';
import { isFolded, rowText } from '../rowLines';
import { DRAW_COVERAGE } from './coverage';
import { DIRECTION_ATTR, UNNAMED_ATTR } from './cells';
import type { Warn } from './readStyle';
import { writeEdge } from './writeEdge';
import { GROUP_STYLE, nodeLines, nodeStyle, regionStyle } from './writeStyle';
import { attrs, vertexXml } from './writeXml';

/** A vertex to write: its cell, less the parent and box the tree gives it. */
interface Vertex { id: string; value: string; style: string; group?: boolean }

/**
 * Which cell holds each item: a container its members, a pool its lanes, a
 * lane its members, and a group what no region holds. An earlier claim wins,
 * and a claim that would put a cell inside itself is ignored.
 */
function parentsOf(data: DiagramData, known: ReadonlySet<string>, warn: Warn): Map<string, string> {
  const parent = new Map<string, string>();
  const within = (id: string, of: string): boolean => {
    for (let up: string | undefined = of; up !== undefined; up = parent.get(up)) if (up === id) return true;
    return false;
  };
  const claim = (member: string, holder: string): boolean => {
    if (!known.has(member) || !known.has(holder) || parent.has(member) || within(member, holder)) return false;
    parent.set(member, holder);
    return true;
  };
  // What the diagram lets each hold: a container or lane, nodes and containers; a cluster, nodes and clusters.
  const nodeIds = new Set(data.nodes.map((n) => n.id));
  const containerIds = new Set((data.containers ?? []).filter((c) => c.role === 'container').map((c) => c.id));
  const clusterIds = new Set((data.clusters ?? []).map((g) => g.id));
  const regionHolds = (m: string): boolean => nodeIds.has(m) || containerIds.has(m);
  const clusterHolds = (m: string): boolean => nodeIds.has(m) || clusterIds.has(m);
  for (const c of data.containers ?? []) {
    // Only a pool's lanes are drawn, and written; a container's hold nothing, and a pool's own members are not drawn in it.
    if (c.role !== 'pool') for (const m of c.members ?? []) if (regionHolds(m)) claim(m, c.id);
    for (const lane of c.role === 'pool' ? c.lanes ?? [] : []) {
      claim(lane.id, c.id);
      for (const m of lane.members ?? []) if (regionHolds(m)) claim(m, lane.id);
    }
  }
  // A member an earlier cluster holds stays in it, so only a region's members can move into a cluster.
  const regions = new Set((data.containers ?? []).flatMap((c) => [c.id, ...(c.role === 'pool' ? c.lanes ?? [] : []).map((l) => l.id)]));
  const inRegion = (m: string): boolean => regions.has(parent.get(m) ?? '');
  for (const g of data.clusters ?? []) {
    const members = g.members.filter(clusterHolds);
    const held = new Set(members.map((m) => parent.get(m)));
    const region = held.size === 1 ? [...held][0] : undefined;
    if (region !== undefined && regions.has(region) && !parent.has(g.id) && !within(g.id, region)) {
      parent.set(g.id, region);
      for (const m of members) parent.delete(m);
    } else if (members.some(inRegion)) {
      warn('Groups reaching into a container or lane kept only the members outside it.');
    }
    for (const m of members) claim(m, g.id);
  }
  return parent;
}

const regionLabel = (c: { label?: string }): string => c.label ?? '';

/** The height a node states, which it is written at; a folded node is drawn as its header band, which the scene sizes. */
const statedHeight = (node: DataNode | undefined): number | undefined => (node === undefined || isFolded(node) ? undefined : node.height);

function vertices(data: DiagramData, theme: DiagramTheme, headerOf: (id: string) => ContainerHeader | undefined, warn: Warn): Vertex[] {
  const out: Vertex[] = [];
  const pools: DataContainer[] = [];
  for (const c of data.containers ?? []) {
    out.push({ id: c.id, value: regionLabel(c), style: regionStyle(c, headerOf(c.id), theme) });
    if (c.role === 'pool') pools.push(c);
  }
  for (const pool of pools) {
    (pool.lanes ?? []).forEach((lane, i) => {
      out.push({ id: lane.id, value: regionLabel(lane), style: regionStyle({ ...lane, role: 'lane' }, headerOf(lane.id), theme, i) });
    });
  }
  for (const g of data.clusters ?? []) {
    const value = [g.label, ...(g.rows ?? []).map(rowText)].filter((l) => l !== undefined).join('\n');
    out.push({ id: g.id, value, style: GROUP_STYLE, group: true });
  }
  for (const n of data.nodes) out.push({ id: n.id, value: nodeLines(n, warn).join('\n'), style: nodeStyle(n, theme, warn) });
  return out;
}

/**
 * Writes `page`, the `index`th, as a `<diagram>` element. A page with
 * unplaced nodes is laid out first, as an import would. A node is written the
 * size it states, which is its drawn size in a document read from a scene;
 * anything else the size `diagramScene` gives it with estimated text.
 */
export function writePage(page: GraphPage, index: number, theme: DiagramTheme, warn: Warn): string {
  pageLosses(page, theme, DRAW_COVERAGE, warn);
  const laid = needsLayout(page) ? laidOutPage(page, { theme }) : page;
  const { data } = laid;
  // In world: the tree below makes each box relative to the cell holding it. Only the boxes are read, and the edges
  // are written from the data, so the scene is built without them: an edge id another cell has is numbered below.
  const specs = new Map(diagramScene({ ...data, edges: [] }, { layout: 'none', theme, composition: IDENTITY_POSE_COMPOSITION })
    .map((s) => [s.id as string, s]));
  const headerOf = (id: string) => (specs.get(id)?.data.diagram as { container?: { header?: ContainerHeader } } | undefined)?.container?.header;
  const items = vertices(data, theme, headerOf, warn);
  const ids = new Set(items.map((v) => v.id));
  const parent = parentsOf(data, ids, warn);
  const children = new Map<string | undefined, Vertex[]>();
  for (const v of items) {
    const list = children.get(parent.get(v.id));
    if (list === undefined) children.set(parent.get(v.id), [v]);
    else list.push(v);
  }

  const nodes = new Map(data.nodes.map((n) => [n.id, n]));
  const boxes = new Map<string, Rect>();
  const boxOf = (v: Vertex): Rect | undefined => {
    if (!boxes.has(v.id)) {
      const pose = specs.get(v.id)?.pose;
      const node = nodes.get(v.id);
      const box = v.group === true ? unionRects((children.get(v.id) ?? []).map(boxOf).filter((b): b is Rect => b !== undefined)) ?? undefined
        : pose === undefined ? undefined
          : { x: pose.x, y: pose.y, width: node?.width ?? pose.width, height: statedHeight(node) ?? pose.height };
      if (box !== undefined) boxes.set(v.id, box);
    }
    return boxes.get(v.id);
  };
  // Ids no item on the page has, for the root and layer cells every graph model has.
  const root = freshId('0', ids, { from: 2, bare: true });
  const layer = freshId('1', new Set([...ids, root]), { from: 2, bare: true });
  let cells = '';
  const emit = (holder: string | undefined, holderCell: string, origin: Vec2): void => {
    for (const v of children.get(holder) ?? []) {
      const box = boxOf(v);
      if (box === undefined) {
        emit(v.id, holderCell, origin);
        continue;
      }
      cells += vertexXml({ ...v, parent: holderCell }, box, origin);
      emit(v.id, v.id, box);
    }
  };
  emit(undefined, layer, { x: 0, y: 0 });
  const edgePage = { theme, layer, nodes, boxes, taken: new Set([...ids, root, layer]), warn };
  for (const edge of data.edges) cells += writeEdge(edge, edgePage) ?? '';

  const model = attrs([
    ['grid', '1'], ['gridSize', '10'], ['page', '1'], ['pageScale', '1'], ['pageWidth', laid.width], ['pageHeight', laid.height],
    [DIRECTION_ATTR, page.direction],
  ]);
  const name = pageName(page, index);
  return `  <diagram${attrs([['id', page.id], ['name', name], [UNNAMED_ATTR, page.name === undefined ? name : undefined]])}>\n    <mxGraphModel${model}>\n      <root>\n`
    + `        <mxCell${attrs([['id', root]])} />\n        <mxCell${attrs([['id', layer], ['parent', root]])} />\n`
    + `${cells}      </root>\n    </mxGraphModel>\n  </diagram>\n`;
}
