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

/**
 * How many of `shown`, the siblings under `parent` a drag left behind, lie behind a drop at gap `at` of the list's
 * top level, where the page run's children are listed beside the other roots. A sibling is behind when its front-most
 * row there is at or past the gap; the run, whose rows are its children's, counts by the first of them.
 */
function behindTopGap(
  childrenOf: (id: NodeId) => readonly NodeId[],
  roots: readonly NodeId[],
  run: NodeId | null,
  moved: ReadonlySet<string>,
  parent: string | null,
  shown: readonly NodeId[],
  at: number,
): number {
  const owners: (NodeId | undefined)[] = [];
  for (const root of [...roots].reverse()) {
    if (root !== run) {
      if (!moved.has(root)) owners.push(parent === null ? root : undefined);
      continue;
    }
    for (const kid of [...childrenOf(root)].reverse()) {
      if (!moved.has(kid)) owners.push(parent === null ? root : parent === run ? kid : undefined);
    }
  }
  return shown.filter((id) => {
    const first = owners.indexOf(id);
    return first < 0 || first >= at;
  }).length;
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
  const pages = new Map(placedPagesOf(scene).map((page) => [page.id, page]));
  const build = (ids: readonly NodeId[], extra: Partial<LayerListItem>): LayerListItem[] =>
    [...ids].reverse().flatMap((id) => {
      const node = scene.get(id);
      if (!node) return [];
      const kids = scene.childrenOf(id);
      if (id === run) return build(kids, extra);
      const page = node.page === undefined ? undefined : pages.get(pageIdOf(scene, id)!);
      // A group or a page is a container even when empty, so the list still offers a drop into it; a mark lists
      // children only when it holds some.
      const container = node.kind === 'group' || page !== undefined;
      const children = kids.length > 0 || container ? { children: build(kids, extra) } : {};
      if (page !== undefined) return [{ id, label: pageName(page, page.index), fixed: true, ...children }];
      return [{
        ...itemFor(node), ...extra, id, visible: node.hidden !== true, locked: node.locked === true, ...children,
      }];
    });

  const content = build(scene.roots.filter((id) => !isAnnotation(id)), annotations ? { removable: false } : {});
  const annotationRows: LayerListItem[] = annotations
    ? [...annotationLayers].reverse().map((layer) => ({
      id: `${ANNOTATION_LAYER_ROW}${layer.id}`,
      label: annotations.labelOf?.(layer.id) ?? layer.id,
      nonPrinting: true,
      visible: layer.visible,
      locked: layer.locked,
      removable: false,
      renamable: false,
      children: build(scene.roots.filter((id) => scene.get(id)?.layer === layer.id), { nonPrinting: true }),
    }))
    : [];
  const picked = annotations?.picked ?? null;
  // The parent a drop really lands under: none for an annotation layer's row, which holds that layer's roots, and
  // the top level's own parent for a drop there. `canMove` and `onReorder` both ask it, so they cannot disagree.
  const dropParent = (parentId: string | null, ids: readonly string[]): string | null =>
    annotationLayerOf(parentId) !== null ? null : (parentId ?? topParent(scene, run, ids));
  const layerIndex = (layer: string | undefined): number => scene.layers.findIndex((l) => l.id === layer);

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
    canMove: ({ ids, parentId }) => {
      if (ids.some((id) => id.startsWith(ANNOTATION_LAYER_ROW))) return false;
      const into = dropLayer(parentId);
      if (!ids.every((id) => (isAnnotation(id) ? scene.get(asNodeId(id))?.layer === into : into === null))) return false;
      // The scene refuses a child on a layer below its parent's, so a drop that would put one there is refused here.
      const parent = dropParent(parentId, ids);
      if (parent === null) return true;
      const floor = layerIndex(scene.get(asNodeId(parent))?.layer);
      return ids.every((id) => {
        const node = scene.get(asNodeId(id));
        return node === undefined || node.parent === parent || layerIndex(node.layer) >= floor;
      });
    },
    onReorder: ({ ids, parentId, index }) => {
      // An annotation layer's row holds roots on that layer; it is no node of the scene.
      const layer = annotationLayerOf(parentId);
      const parent = dropParent(parentId, ids);
      const moved = new Set(ids);
      const left = (parent === null ? scene.roots : scene.childrenOf(asNodeId(parent))).filter((id) => !moved.has(id));
      // `index` counts from the front among the rows the drag left behind, the annotation rows heading the top
      // level among them; the rows shown stand for the siblings of the list's own level.
      const shown = parentId !== null && layer === null
        ? left
        : left.filter((id) => (layer !== null ? scene.get(id)?.layer === layer : !isAnnotation(id)));
      const at = parentId === null ? Math.max(0, index - annotationRows.length) : index;
      const back = parentId === null && layer === null
        ? behindTopGap((id) => scene.childrenOf(id), scene.roots.filter((id) => !isAnnotation(id)), run, moved, parent, shown, at)
        : Math.max(0, shown.length - at);
      const to = back < shown.length ? left.indexOf(shown[back]!) : shown.length > 0 ? left.indexOf(shown.at(-1)!) + 1 : left.length;
      // A node from another container joins this one first, back to front as the scene orders children.
      const joining = [...ids].reverse().flatMap((id) => {
        const from = scene.get(asNodeId(id))?.parent ?? null;
        return from === parent ? [] : [coreOps.reparent({ id, fromParentId: from, toParentId: parent })];
      });
      // The dragged rows land as one block in their list order, whichever of them joined: `ids` reads front to back,
      // the scene back to front.
      const order = [...left.slice(0, to), ...[...ids].reverse(), ...left.slice(to)];
      commit([...joining, coreOps.setChildOrder({ orders: [{ parentId: parent, ids: order }] })], label);
    },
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
