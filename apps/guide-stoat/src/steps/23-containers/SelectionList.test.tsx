import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { createScene, type RectPose } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { useSelection } from '@weasel-js/editing';
import { ID, STOAT_SCENE } from './document';
import type { StoatData, StoatLayer } from './model';
import { SelectionList, listedOf } from './SelectionList';

const sceneOf = () => createScene<StoatData, StoatLayer, RectPose>(STOAT_SCENE);
type StoatScene = ReturnType<typeof sceneOf>;

function List({ scene, onSelection }: { scene: StoatScene; onSelection(ids: readonly NodeId[]): void }) {
  const selection = useSelection({ scene, mode: 'multiple', order: () => listedOf(scene).map((n) => n.id) });
  onSelection(selection.get());
  return <SelectionList scene={scene} selection={selection} pages={[]} />;
}

/** The list over Stoat's opening document, with Start selected, after `prepare` has run on its scene. */
function mount(prepare: (scene: StoatScene) => void) {
  const scene = sceneOf();
  prepare(scene);
  let selected: readonly NodeId[] = [];
  render(<List scene={scene} onSelection={(ids) => { selected = ids; }} />);
  const rowOf = (name: string) => screen.getByText(name).closest<HTMLElement>('[tabindex]')!;
  const press = (name: string, how: 'click' | 'Enter') => {
    const row = rowOf(name);
    row.focus();
    if (how === 'click') fireEvent.click(row);
    else fireEvent.keyDown(row, { key: 'Enter' });
  };
  press('Start', 'click');
  return { press, rowOf, selected: () => selected };
}

it.each([
  ['a locked box', 'Work', (scene: StoatScene) => scene.setLocked(ID.work, true)],
  ['a hidden box', 'Later', (scene: StoatScene) => scene.setHidden(ID.later, true)],
  ['a member of a locked group', 'Done', (scene: StoatScene) => scene.setLocked(ID.group, true)],
] as const)("leaves the selection alone when %s's row is clicked or entered", (_what, name, prepare) => {
  const { press, rowOf, selected } = mount(prepare);
  expect(selected()).toEqual([ID.start]);
  press(name, 'click');
  expect(selected()).toEqual([ID.start]);
  press(name, 'Enter');
  expect(selected()).toEqual([ID.start]);
  expect(rowOf(name).closest('[aria-disabled]')?.getAttribute('aria-disabled')).toBe('true');
});
