import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { createScene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { useSelection } from '@weasel-js/editing';
import { ID, STOAT_SCENE } from './document';
import type { StoatData, StoatLayer } from './model';
import { SelectionList, listedOf } from './SelectionList';

type StoatScene = ReturnType<typeof createScene<StoatData, StoatLayer>>;

function List({ scene, onSelection }: { scene: StoatScene; onSelection(ids: readonly NodeId[]): void }) {
  const selection = useSelection({ scene, mode: 'multiple', order: () => listedOf(scene).map((n) => n.id) });
  onSelection(selection.get());
  return <SelectionList scene={scene} selection={selection} pages={[]} />;
}

it.each<[string, (scene: StoatScene) => void]>([
  ['a hidden box', (scene) => scene.setHidden(ID.work, true)],
  ['a locked box', (scene) => scene.setLocked(ID.work, true)],
  ['a box in a locked group', (scene) => scene.setLocked(ID.group, true)],
])('leaves the selection alone when the row of %s is clicked or entered, and marks it disabled', (_name, change) => {
  const scene = createScene<StoatData, StoatLayer>(STOAT_SCENE);
  change(scene);
  let selected: readonly NodeId[] = [];
  render(<List scene={scene} onSelection={(ids) => { selected = ids; }} />);
  const row = (name: string) => screen.getByText(name).closest<HTMLElement>('[role="option"]')!;
  fireEvent.click(row('Start'));
  expect(selected).toEqual([ID.start]);
  fireEvent.click(row('Work'));
  row('Work').focus();
  fireEvent.keyDown(row('Work'), { key: 'Enter' });
  expect(selected).toEqual([ID.start]);
  expect(row('Work').getAttribute('aria-disabled')).toBe('true');
  expect(row('Start').getAttribute('aria-disabled')).toBeNull();
});
