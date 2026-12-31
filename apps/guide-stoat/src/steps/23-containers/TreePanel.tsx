import { asNodeId, type Scene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { LayerList, type LayerListItem } from '@weasel-js/ui/components/LayerList';

/** What a row id starts with, by what the row stands for. Both kinds carry one, because a node's id may be any string,
 *  a layer's name or prefix included. */
const LAYER_ROW = 'layer:';
const NODE_ROW = 'node:';
const layerRowId = (id: string) => `${LAYER_ROW}${id}`;
const nodeRowId = (id: NodeId) => `${NODE_ROW}${id}`;

/** What a node is besides content: a page, or the run that holds the pages. */
function structureOf(node: { page?: unknown; pageRun?: unknown }): string {
  if (node.pageRun !== undefined) return ' (page run)';
  return node.page !== undefined ? ' (page)' : '';
}

/** A node's ancestors when its parent is on another layer, so its row is a root of its own layer's and none of them
 *  is a row around it. A hidden ancestor hides it all the same, so a solo of its row must keep them shown. */
function crossedAncestorsOf<TData, TLayer extends string>(scene: Scene<TData, TLayer>, id: NodeId): NodeId[] {
  const node = scene.get(id)!;
  if (node.parent === null || scene.get(node.parent)?.layer === node.layer) return [];
  const out: NodeId[] = [];
  for (let up: NodeId | null = node.parent; up !== null; up = scene.get(up)?.parent ?? null) out.push(up);
  return out;
}

/** A node's row, and under it its children on the same layer, in child order. Its toggles show the node's own
 *  flags, and its label says when the node is a page or the page run. */
function nodeRow<TData, TLayer extends string>(scene: Scene<TData, TLayer>, id: NodeId): LayerListItem {
  const node = scene.get(id)!;
  const children = scene.childrenOf(id).filter((child) => scene.get(child)?.layer === node.layer);
  const above = crossedAncestorsOf(scene, id);
  return {
    id: nodeRowId(id), label: `${id}${structureOf(node)}`, visible: !node.hidden, locked: node.locked === true,
    ...(above.length > 0 ? { dependsOn: above.map(nodeRowId) } : {}),
    ...(children.length > 0 ? { children: children.map((child) => nodeRow(scene, child)) } : {}),
  };
}

/** A scene layer's row, holding the layer's nodes as the tree holds them. Its toggles show the layer's flags. */
function layerRow<TData, TLayer extends string>(
  scene: Scene<TData, TLayer>, layer: Scene<TData, TLayer>['layers'][number],
): LayerListItem {
  // The layer's own roots: a node with no parent, or one tagged above its parent's layer.
  const roots = scene.nodesOnLayer(layer.id)
    .filter((node) => node.parent === null || scene.get(node.parent)?.layer !== layer.id);
  return {
    id: layerRowId(layer.id), label: `${layer.id} layer`, visible: layer.visible, locked: layer.locked,
    children: roots.map((node) => nodeRow(scene, node.id)),
  };
}

/** The scene's other view, as the kit's layer list: each layer, bottom first, with its nodes nested as the tree
 *  holds them, so the rows read top to bottom in the order they paint. The page run and its pages are nodes like
 *  the rest, so they are listed, with what is on each page under it. A row's checkbox and lock write the flags
 *  of what the row stands for: a layer's through the layer edits, a node's through the node edits. */
export function TreePanel<TData, TLayer extends string>({ scene }: { scene: Scene<TData, TLayer> }) {
  const write = (
    label: string,
    changes: Readonly<Record<string, boolean>>,
    layer: (id: TLayer, on: boolean) => void,
    node: (id: NodeId, on: boolean) => void,
  ) => {
    // One click can change several rows, as a solo does, and one batch makes them one undo entry.
    scene.batch(label, () => {
      for (const [row, on] of Object.entries(changes)) {
        if (row.startsWith(LAYER_ROW)) layer(row.slice(LAYER_ROW.length) as TLayer, on);
        else node(asNodeId(row.slice(NODE_ROW.length)), on);
      }
    });
  };
  return (
    <LayerList
      aria-label="Paint order"
      items={scene.layers.map((layer) => layerRow(scene, layer))}
      onVisibilityChange={(changes) => write('Visibility', changes, scene.setLayerVisible, (id, on) => scene.setHidden(id, !on))}
      onLockChange={(changes) => write('Lock', changes, scene.setLayerLocked, scene.setLocked)}
    />
  );
}
