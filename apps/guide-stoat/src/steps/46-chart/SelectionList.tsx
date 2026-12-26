import type { CSSProperties } from 'react';
import {
  asNodeId, isPageStructure, pageIdOf, pageName, type NodeId, type PlacedPage, type Scene, type SceneNode,
  type SelectionApi,
} from '@weasel-js/core';
import { plotRootOf } from '@weasel-js/plot';
import { ItemList } from '@weasel-js/ui/components/ItemList';
import { listSelectable, useEnteredGroupId } from '../36-large/listReach';
import type { StoatData, StoatLayer } from './model';

type StoatScene = Scene<StoatData, StoatLayer>;
type StoatNode = SceneNode<StoatData, StoatLayer>;

/** A row's depth, which the stylesheet indents it by: a step for each ancestor. */
const depthProps = (depth: number) => ({ 'data-depth': depth, style: { '--stoat-depth': depth } as CSSProperties });

/** Whether a node is a picture: one holding the kit's image data, which a dropped image file becomes. */
function isPicture(node: StoatNode): boolean {
  return node.data !== undefined && 'image' in node.data;
}

/** The list's rows: every box, lane, group, and picture, in the order they paint. A page and the page run are
 *  groups too, but they are structure, which is never selected, so they get no row. */
export function listedOf(scene: StoatScene): StoatNode[] {
  return scene.nodesOnLayer('boxes').filter(isListed);
}

/** Whether a node gets a row: a box, lane, group, or picture, and no page structure. A link and a label get none. */
function isListed(n: StoatNode): boolean {
  return !isPageStructure(n) && (n.kind === 'group' || n.data?.role === 'box' || n.data?.role === 'lane' || isPicture(n));
}

/** A row's name: a box's label, a lane's title, a chart's title, a group's members' names, or "Picture". A chart is
 *  a group too, but its members are marks the spec draws, with no names of their own. A group names only the members
 *  that have rows, so a link grouped with its boxes adds no name. */
export function nameOf(scene: StoatScene, node: StoatNode): string {
  if (node.data?.role === 'lane') return node.data.title;
  if (isPicture(node)) return 'Picture';
  const chart = plotRootOf(node)?.data;
  if (chart) return chart.title ?? 'Chart';
  const children = scene.childrenOf(node.id).flatMap((id) => scene.get(id) ?? []);
  if (node.kind === 'group') return `Group (${children.filter(isListed).map((child) => nameOf(scene, child)).join(', ')})`;
  const label = children.find((child) => child.data?.role === 'label')?.data;
  return label?.role === 'label' && label.text.trim() !== '' ? label.text : node.id;
}

/** How deep a row is indented: its ancestors, not counting the page and the page run above them. */
function depthOf(scene: StoatScene, id: NodeId): number {
  return scene.ancestorsOf(id).filter((ancestor) => !isPageStructure(scene.get(ancestor))).length;
}

/** The name of the page a node is on: the nearest page above it in the tree. A node under no page is on none. */
function pageOf(scene: StoatScene, pages: readonly PlacedPage[], id: NodeId): string {
  const page = pages.find((p) => p.id === pageIdOf(scene, id));
  return page ? pageName(page, page.index) : 'No page';
}

interface SelectionListProps {
  scene: StoatScene;
  selection: SelectionApi;
  /** The scene's pages, in order. */
  pages: readonly PlacedPage[];
}

/** Every box, lane, group, and picture, as the kit's item list, each row naming the page its node is on. A click on a
 *  row, or Enter or Space on it, goes to the selection's click policy with the modifiers that were held; a row the
 *  scene would not select, being hidden or locked, or one outside the entered group, declines a click, though a
 *  Shift-click on it still ends a range. Shift with a key that moves focus selects a range, less those rows. */
export function SelectionList({ scene, selection, pages }: SelectionListProps) {
  const group = useEnteredGroupId(scene);
  const reachable = (ids: readonly NodeId[]) => listSelectable(scene, group, ids);
  /** The rows from `from` to `to` that a Shift-click on a row out of reach selects: those between it would select,
   *  else the selection as it is, so a range with none of them changes nothing. */
  const rangeTo = (from: NodeId, to: NodeId): readonly NodeId[] => {
    const ids = listedOf(scene).map((n) => n.id);
    const [a, b] = [ids.indexOf(from), ids.indexOf(to)];
    const range = a < 0 || b < 0 ? [] : reachable(ids.slice(Math.min(a, b), Math.max(a, b) + 1));
    return range.length > 0 ? range : selection.get();
  };
  return (
    <ItemList
      className="stoat-list"
      containerProps={{ 'aria-label': 'Boxes' }}
      selectionMode="multiple"
      rows={listedOf(scene).map((node) => ({
        id: node.id,
        label: (
          <span className="stoat-list-row">
            <span className="stoat-list-name">{nameOf(scene, node)}</span>
            <span className="stoat-list-page">{pageOf(scene, pages, node.id)}</span>
          </span>
        ),
        selected: selection.contains(node.id),
        rowProps: {
          ...depthProps(depthOf(scene, node.id)),
          'aria-disabled': reachable([node.id]).length === 0 || undefined,
        },
      }))}
      onAction={(id, _index, mods) => {
        const target = asNodeId(id);
        const modifiers = { shift: mods.shiftKey, meta: mods.metaKey, ctrl: mods.ctrlKey };
        if (reachable([target]).length > 0) selection.applyClick(target, modifiers);
        // A row it would not select still ends a range, which takes the rows between that it would.
        else if (selection.intentOf(modifiers) === 'range') selection.applyClick(target, modifiers, rangeTo);
      }}
      // Shift with the arrows, Home, or End selects the rows between, less those a click would decline.
      onSelectRange={(ids, anchor) => {
        const range = reachable(ids.map(asNodeId));
        // The anchor goes last: the selection ranges its next Shift-click from the last id of one set this way.
        if (range.length > 0) selection.set([...range.filter((id) => id !== anchor), ...range.filter((id) => id === anchor)]);
      }}
    />
  );
}
