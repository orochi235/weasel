import {
  asNodeId,
  defaultCommitAdapter, dispatchApplyBatch, isAnnotationLayer, pageName, pageIdOf, pageRunOf, placedPagesOf,
  withoutPageStructure,
} from '@weasel-js/core';
import type { NodeId, SelectionApi } from '@weasel-js/routing';
import type { Op } from '@weasel-js/history';
import type { Scene, SceneNode } from '@weasel-js/core';
import type { LayerListItem, LayerListProps } from '@weasel-js/ui/components/LayerList';
import * as coreOps from '@weasel-js/core/ops';

/** The id prefix of an annotation layer's own row, which holds its nodes. */
export const ANNOTATION_LAYER_ROW = 'annotation-layer:';

/** The annotation layer whose row `row` is, if it is one. */
const annotationLayerOf = (row: string | null): string | null =>
  row?.startsWith(ANNOTATION_LAYER_ROW) ? row.slice(ANNOTATION_LAYER_ROW.length) : null;

/** How a {@link useSceneLayerList} list shows annotation layers. */
export interface SceneLayerListAnnotations {
  /** The picked annotation node, which reads as a selected row. */
  picked: string | null;
  /** Selecting an annotation row picks it, leaving the content selection as it was; a selection holding no annotation picks `null`. */
  pick(id: string | null): void;
  /** The row label for annotation layer `layer`. Default: its id. */
  labelOf?(layer: string): string;
}

/** Arguments for {@link useSceneLayerList}. */
export interface UseSceneLayerListOptions<TData, TLayer extends string, TPose> {
  scene: Scene<TData, TLayer, TPose>;
  selection: SelectionApi;
  /** What the reorder op is dispatched against. Default: the scene itself, as one history entry. */
  adapter?: object;
  /** A row's content for a node: its label, a leading swatch or icon. Its
   *  `visible` and `locked` come from the node's own flags. */
  itemFor: (node: SceneNode<TData, TLayer, TPose>) => Omit<LayerListItem, 'id' | 'children'>;
  /** The data a rename to `label` writes, which makes rows renamable. The
   *  scene has no name of its own, so where one lives is the consumer's call. */
  rename?: (node: SceneNode<TData, TLayer, TPose>, label: string) => TData;
  /** Label of the reorder's history entry. Default `'Reorder'`. */
  label?: string;
  /** Given, each annotation layer (`isAnnotationLayer`) gets a row holding its
   *  nodes, marked not printed: the layer can be hidden and locked, its nodes
   *  picked and removed. Absent, annotations are left out of the list — the canvas still
   *  draws them. */
  annotations?: SceneLayerListAnnotations;
}

/** Commits a toggle's `changes` as one history entry, named for every change it makes. An annotation layer's row
 *  toggles the layer through `layerTo`, since a layer is no node and has no op; the layer setters and the node ops run
 *  inside one `scene.batch`, so the click undoes as one step. */
function commitToggle<TLayer extends string>(
  scene: Pick<Scene<unknown, TLayer, unknown>, 'batch'>,
  commit: (ops: Op[], entry: string) => void,
  changes: Readonly<Record<string, boolean>>,
  layerTo: (layer: TLayer, on: boolean) => void,
  opOf: (id: string, on: boolean) => Op,
  [on, off, mixed]: readonly [string, string, string],
): void {
  const values = Object.values(changes);
  if (values.length === 0) return;
  // The entry names the direction every row went, or `mixed` for an Alt-click that went both ways.
  const entry = values.every(Boolean) ? on : values.some(Boolean) ? mixed : off;
  scene.batch(entry, () => {
    const ops = Object.entries(changes).flatMap(([id, to]) => {
      if (!id.startsWith(ANNOTATION_LAYER_ROW)) return [opOf(id, to)];
      layerTo(id.slice(ANNOTATION_LAYER_ROW.length) as TLayer, to);
      return [];
    });
    if (ops.length > 0) commit(ops, entry);
  });
}

function layerListOrder<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>, run: NodeId | null, annotationLayers: ReadonlySet<string>,
) {
  const layers = new Map(scene.layers.map((layer, index) => [layer.id, index]));
  const layerOf = (id: NodeId) => scene.get(id)?.layer;
  const rank = (id: NodeId) => layers.get(layerOf(id)!) ?? -1;
  const ordered = (ids: readonly NodeId[]) => [...ids].reverse().sort((a, b) => rank(b) - rank(a));
  const belongs = (id: NodeId, layer: string | null) => {
    const own = layerOf(id);
    return layer === null ? !annotationLayers.has(own ?? '') : own === layer;
  };
  const siblings = (parent: NodeId | null) => parent === null ? scene.roots : scene.childrenOf(parent);
  const under = (parent: NodeId | null, layer: string | null) =>
    ordered(siblings(parent).filter((id) => belongs(id, layer)));
  const roots = under(null, null);
  const top = roots.flatMap((id) => id === run ? under(run, null) : [id]).sort((a, b) => rank(b) - rank(a));
  const annotationRoots = new Map<string, NodeId[]>();
  for (const layer of scene.layers) {
    if (!annotationLayers.has(layer.id)) continue;
    const roots = scene.nodesOnLayer(layer.id)
      .filter((node) => node.parent === null || layerOf(node.parent) !== layer.id)
      .map((node) => node.id).reverse();
    annotationRoots.set(layer.id, roots);
  }
  return { under, top, annotationRoots, rank, siblings };
}

/** The `<LayerList>` props `useSceneLayerList` answers. */
export type SceneLayerListProps = Required<Pick<LayerListProps, 'items' | 'selectedIds' | 'onSelectionChange' | 'onReorder' | 'canMove' | 'onVisibilityChange' | 'onLockChange'>>
  & Pick<LayerListProps, 'onRemove' | 'onRename'>;

/**
 * The parent a drop on the list's top level lands under, which holds the run's children and the scene's own roots
 * alike. A drag that stays there keeps its parent; any other goes to the run, or with the pasteboard on, the root.
 */
function topParent(
  scene: Pick<Scene<unknown, string, unknown>, 'get'>, run: NodeId | null, ids: readonly string[],
): NodeId | null {
  const froms = new Set(ids.map((id) => scene.get(asNodeId(id))?.parent ?? null));
  const [from] = froms;
  if (froms.size === 1 && (from === null || from === run)) return from ?? null;
  if (run === null) return null;
  return scene.get(run)!.pageRun!.pasteboard === true ? null : run;
}

/**
 * The props that put a scene in a `<LayerList>`: a row per node, a container's
 * children nested under it, the front-most at the top, selection read from and
 * written to `selection`, a drag — among siblings or into another container —
 * dispatched as reparents and a `setChildOrder` op that lands the rows as one
 * block in list order, and each row's visibility and lock toggling the node's
 * own (`setHidden` / `setLocked` ops), each click one undo step, an Alt-click's batch included.
 * Annotation layers are left out unless `annotations` says how to show them;
 * shown, an annotation moves only within its own layer's row.
 */
export function useSceneLayerList<TData, TLayer extends string, TPose>(
  args: UseSceneLayerListOptions<TData, TLayer, TPose>,
): SceneLayerListProps {
  const { scene, selection, adapter, itemFor, rename, label = 'Reorder', annotations } = args;
  const annotationLayers = scene.layers.filter(isAnnotationLayer);
  const onAnnotation = new Set<string>(annotationLayers.map((l) => l.id));
  const isAnnotation = (id: string) => {
    const layer = scene.get(asNodeId(id))?.layer;
    return layer !== undefined && onAnnotation.has(layer);
  };
  // The annotation layer a drop lands on: a layer's row, or a container on that layer.
  const dropLayer = (parentId: string | null): string | null =>
    annotationLayerOf(parentId) ?? (parentId !== null && isAnnotation(parentId) ? scene.get(asNodeId(parentId))!.layer : null);
  const commit = (ops: Op[], entry: string) => {
    if (adapter) dispatchApplyBatch(adapter, ops, entry);
    else scene.applyBatch(ops, entry, defaultCommitAdapter(scene, selection.adapterMethods));
  };

  // A scene orders children back to front and the list front to back. Rebuilt
  // every render: the scene keeps its identity across a reorder, so a memo keyed
  // on it would serve the order from before. The page run lists as what it holds,
  // and a page as a fixed row of what is on it: pages are edited through the page API.
  const run = pageRunOf(scene);
  const order = layerListOrder(scene, run, onAnnotation);
  const pages = new Map(placedPagesOf(scene).map((page) => [page.id, page]));
  const build = (ids: readonly NodeId[], layer: string | null, extra: Partial<LayerListItem>): LayerListItem[] =>
    ids.flatMap<LayerListItem>((id) => {
      const node = scene.get(id);
      if (!node) return [];
      const kids = order.under(id, layer);
      const page = node.page === undefined ? undefined : pages.get(pageIdOf(scene, id)!);
      // A group or a page is a container even when empty, so the list still offers a drop into it; a mark lists
      // children only when it holds some.
      const container = node.kind === 'group' || page !== undefined;
      const children = kids.length > 0 || container ? { children: build(kids, layer, extra) } : {};
      if (page !== undefined) return [{ id, label: pageName(page, page.index), fixed: true, ...children }];
      return [{
        ...itemFor(node), ...extra, id, visible: node.hidden !== true, locked: node.locked === true, ...children,
      }];
    });

  const content = build(order.top, null, annotations ? { removable: false } : {});
  const annotationRows: LayerListItem[] = annotations
    ? [...annotationLayers].reverse().map((layer) => ({
      id: `${ANNOTATION_LAYER_ROW}${layer.id}`,
      label: annotations.labelOf?.(layer.id) ?? layer.id,
      nonPrinting: true,
      visible: layer.visible,
      locked: layer.locked,
      removable: false,
      renamable: false,
      children: build(order.annotationRoots.get(layer.id) ?? [], layer.id, { nonPrinting: true }),
    }))
    : [];
  const picked = annotations?.picked ?? null;
  // The parent a drop really lands under: none for an annotation layer's row, which holds that layer's roots, and
  // the top level's own parent for a drop there. `canMove` and `onReorder` both ask it, so they cannot disagree.
  const dropParent = (parentId: string | null, ids: readonly string[]): string | null =>
    annotationLayerOf(parentId) !== null ? null : (parentId ?? topParent(scene, run, ids));

  return {
    items: [...annotationRows, ...content],
    selectedIds: [...selection.current.map(String), ...(picked !== null ? [picked] : [])],
    onSelectionChange: (ids) => {
      const notes = ids.filter(isAnnotation);
      const added = notes.filter((id) => id !== picked).at(-1);
      if (annotations) {
        const next = added ?? (picked !== null && notes.includes(picked) ? picked : null);
        if (next !== picked) annotations.pick(next);
      }
      // A click that picks an annotation leaves the content selection as it was.
      if (added !== undefined) return;
      selection.set([...withoutPageStructure(scene, ids.filter((id) => !isAnnotation(id) && !id.startsWith(ANNOTATION_LAYER_ROW)).map(asNodeId))]);
    },
    ...layerListMoves(scene, order, dropParent, dropLayer, isAnnotation, annotationRows.length, commit, label),
    onVisibilityChange: (changes) => commitToggle(scene, commit, changes, (layer: TLayer, on) => scene.setLayerVisible(layer, on),
      (id, on) => coreOps.setHidden({ id, from: scene.get(asNodeId(id))?.hidden === true, to: !on }), ['Show', 'Hide', 'Show Only']),
    onLockChange: (changes) => commitToggle(scene, commit, changes, (layer: TLayer, on) => scene.setLayerLocked(layer, on),
      (id, on) => coreOps.setLocked({ id, from: scene.get(asNodeId(id))?.locked === true, to: on }), ['Lock', 'Unlock', 'Lock Only']),
    ...(rename ? {
      onRename: (id: string, to: string) => {
        const node = scene.get(asNodeId(id));
        if (node) commit([coreOps.setData({ id, from: node.data, to: rename(node, to) })], 'Rename');
      },
    } : {}),
    ...(annotations ? {
      onRemove: (id: string) => {
        const node = scene.get(asNodeId(id));
        if (!node || !isAnnotation(id)) return;
        const siblings = node.parent === null ? scene.roots : scene.childrenOf(node.parent);
        commit([coreOps.delete({ node, index: siblings.indexOf(node.id), label: 'Delete' })], 'Delete');
        if (annotations.picked === id) annotations.pick(null);
      },
    } : {}),
  };
}

function layerListMoves<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  order: ReturnType<typeof layerListOrder<TData, TLayer, TPose>>,
  dropParent: (parentId: string | null, ids: readonly string[]) => string | null,
  dropLayer: (parentId: string | null) => string | null,
  isAnnotation: (id: string) => boolean,
  annotationCount: number,
  commit: (ops: Op[], entry: string) => void,
  label: string,
): Pick<SceneLayerListProps, 'canMove' | 'onReorder'> {
  const gap = ({ ids, parentId, index }: Parameters<SceneLayerListProps['canMove']>[0]) => {
    const layer = annotationLayerOf(parentId);
    const resolved = dropParent(parentId, ids);
    const parent = resolved === null ? null : asNodeId(resolved);
    const moved = new Set(ids);
    const rows = layer !== null ? order.annotationRoots.get(layer) ?? []
      : parentId === null ? order.top : order.under(parent, dropLayer(parentId));
    const shown = rows.filter((id) => !moved.has(id));
    const at = parentId === null ? Math.max(0, index - annotationCount) : index;
    return { parent, moved, shown, at, layer };
  };


  return {
    canMove: (move) => {
      const { ids, parentId } = move;
      if (ids.some((id) => id.startsWith(ANNOTATION_LAYER_ROW))) return false;
      const into = dropLayer(parentId);
      if (!ids.every((id) => (isAnnotation(id) ? scene.get(asNodeId(id))?.layer === into : into === null))) return false;
      const { parent, shown, at, layer } = gap(move);
      if (parentId === null && move.index < annotationCount) return false;
      const floor = parent === null ? -1 : order.rank(parent);
      if (parent !== null && scene.isLocked(parent)) return false;
      const front = shown[at - 1];
      const back = shown[at];
      if (front !== undefined && back !== undefined && order.rank(front) === order.rank(back)) {
        const owner = (id: NodeId) => scene.get(id)?.parent === parent ? id
          : scene.ancestorsOf(id).find((ancestor) => scene.get(ancestor)?.parent === parent);
        const frontOwner = owner(front);
        if (frontOwner !== undefined && frontOwner === owner(back)) return false;
      }
      return ids.every((id, index) => {
        const target = asNodeId(id);
        const node = scene.get(target);
        const rank = order.rank(target);
        return node !== undefined && !scene.isLocked(target)
          && (layer === null || node.parent === null)
          && rank >= floor
          && (index === 0 || order.rank(asNodeId(ids[index - 1]!)) >= rank)
          && (front === undefined || rank <= order.rank(front))
          && (back === undefined || rank >= order.rank(back));
      });
    },
    onReorder: (move) => {
      const { ids } = move;
      const { parent, moved, shown, at } = gap(move);
      const left = order.siblings(parent).filter((id) => !moved.has(id));
      const peers = new Set(left);
      const owner = (id: NodeId): NodeId | undefined => peers.has(id) ? id
        : scene.ancestorsOf(id).find((ancestor) => peers.has(ancestor));
      const before = shown.slice(0, at);
      const after = shown.slice(at);
      const byLayer = new Map<number, string[]>();
      for (const id of [...ids].reverse()) {
        const rank = order.rank(asNodeId(id));
        const block = byLayer.get(rank);
        if (block) block.push(id);
        else byLayer.set(rank, [id]);
      }
      const next: string[] = [...left];
      for (const [rank, block] of byLayer) {
        const front = before.filter((id) => order.rank(id) === rank).map(owner).filter((id) => id !== undefined).at(-1);
        const back = after.filter((id) => order.rank(id) === rank).map(owner).find((id) => id !== undefined);
        const to = back !== undefined ? next.indexOf(back) + 1 : front !== undefined ? next.indexOf(front) : next.length;
        next.splice(to, 0, ...block);
      }
      // A node from another container joins this one first, back to front as the scene orders children.
      const joining = [...ids].reverse().flatMap((id) => {
        const from = scene.get(asNodeId(id))?.parent ?? null;
        return from === parent ? [] : [coreOps.reparent({ id, fromParentId: from, toParentId: parent })];
      });
      commit([...joining, coreOps.setChildOrder({ orders: [{ parentId: parent, ids: next }] })], label);
    },
  };
}
