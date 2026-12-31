import { asNodeId, type Scene } from '@weasel-js/core';
import type { NodeId, SelectionApi } from '@weasel-js/routing';
import { ItemList } from '@weasel-js/ui/components/ItemList';
import type { StoatLayer, StoatData } from '../36-large/model';

type StoatScene = Scene<StoatData, StoatLayer>;

/** Every box, in paint order, named by its label. */
function boxesOf(scene: StoatScene): { id: NodeId; name: string }[] {
  return scene.nodesOnLayer('boxes').flatMap((node) => {
    if (node.data?.role !== 'box') return [];
    const label = scene.childrenOf(node.id).map((id) => scene.get(id)?.data).find((data) => data?.role === 'label');
    return [{ id: node.id, name: label?.role === 'label' && label.text.trim() !== '' ? label.text : node.id }];
  });
}

interface BoxListProps {
  scene: StoatScene;
  selection: SelectionApi;
  /** Told the box a row's click, Enter, or Space picked. */
  onPick: (id: NodeId) => void;
}

/** The boxes as the kit's item list, each row marked while its box is selected. A pick selects one box; Shift with an
 *  arrow key selects the rows it runs over, and leaves the camera alone. */
export function BoxList({ scene, selection, onPick }: BoxListProps) {
  return (
    <ItemList
      containerProps={{ 'aria-label': 'Boxes' }}
      selectionMode="multiple"
      rows={boxesOf(scene).map(({ id, name }) => ({ id, label: name, selected: selection.contains(id) }))}
      onAction={(id) => onPick(asNodeId(id))}
      // The anchor goes last: the selection's Shift+click ranges from the last id it was set to.
      onSelectRange={(ids, anchor) => selection.set([...ids.filter((id) => id !== anchor), anchor].map(asNodeId))}
    />
  );
}
