import type { CSSProperties } from 'react';
import { asNodeId, type Scene, type SceneNode, type SelectionApi } from '@weasel-js/core';
import { ItemList } from '@weasel-js/ui/components/ItemList';
import type { StoatData, StoatLayer } from './model';

type StoatScene = Scene<StoatData, StoatLayer>;
type StoatNode = SceneNode<StoatData, StoatLayer>;

/** A row's depth, which the stylesheet indents it by: a step for each ancestor. */
const depthProps = (depth: number) => ({ 'data-depth': depth, style: { '--stoat-depth': depth } as CSSProperties });

/** The list's rows: every box and group, in the order they paint. */
export function listedOf(scene: StoatScene): StoatNode[] {
  return scene.nodesOnLayer('boxes').filter((n) => n.data.role === 'box' || n.kind === 'group');
}

/** A row's name: a box's label, or a group's members' names. */
function nameOf(scene: StoatScene, node: StoatNode): string {
  const children = scene.childrenOf(node.id).flatMap((id) => scene.get(id) ?? []);
  if (node.kind === 'group') return `Group (${children.map((child) => nameOf(scene, child)).join(', ')})`;
  const label = children.find((child) => child.data.role === 'label')?.data;
  return label?.role === 'label' && label.text.trim() !== '' ? label.text : node.id;
}

/** Every box and group, as the kit's item list. A click on a row, or Enter or Space on it, goes to the selection's
 *  click policy with the modifiers that were held. */
export function SelectionList({ scene, selection }: { scene: StoatScene; selection: SelectionApi }) {
  return (
    <ItemList
      className="stoat-list"
      containerProps={{ 'aria-label': 'Boxes' }}
      selectionMode="multiple"
      rows={listedOf(scene).map((node) => ({
        id: node.id,
        label: nameOf(scene, node),
        selected: selection.contains(node.id),
        rowProps: {
          ...depthProps(scene.ancestorsOf(node.id).length),
          'aria-disabled': scene.selectable([node.id]).length === 0 || undefined,
        },
      }))}
      onAction={(id, _index, mods) => {
        const target = asNodeId(id);
        if (scene.selectable([target]).length === 0) return;
        selection.applyClick(target, { shift: mods.shiftKey, meta: mods.metaKey, ctrl: mods.ctrlKey });
      }}
      onSelectRange={(ids, anchor) => {
        const range = scene.selectable(ids.map(asNodeId));
        // The anchor goes last: the selection ranges its next Shift-click from the last id of one set this way.
        if (range.length > 0) selection.set([...range.filter((id) => id !== anchor), ...range.filter((id) => id === anchor)]);
      }}
    />
  );
}
