import { expect, it } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { asNodeId, createScene, type RectPose, type Scene } from '@weasel-js/core';
import { useSelection } from '@weasel-js/editing';
import type { StoatData } from './drawBox';
import { SelectionList, listedOf } from './SelectionList';
import type { StoatLayer } from './Stoat';

type StoatScene = Scene<StoatData, StoatLayer, RectPose>;
const box = { role: 'box', fill: { paint: { color: '#000' } }, stroke: { paint: { color: '#000' }, width: 1 } } as const;
const pose = { x: 0, y: 0, width: 10, height: 10 };

function sceneOf() {
  const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
  for (const id of ['start', 'locked', 'hidden']) scene.add({ id: asNodeId(id), kind: 'mark', layer: 'boxes', pose, data: box });
  const group = scene.add({ id: asNodeId('group'), kind: 'group', layer: 'boxes', pose, data: { role: 'group' } });
  scene.add({ id: asNodeId('member'), parent: group, kind: 'mark', layer: 'boxes', pose, data: box });
  scene.setLocked(asNodeId('locked'), true);
  scene.setLocked(group, true);
  scene.setHidden(asNodeId('hidden'), true);
  return scene;
}

function List({ scene, onSelection }: { scene: StoatScene; onSelection: (ids: readonly string[]) => void }) {
  const selection = useSelection({ scene, mode: 'multiple', order: () => listedOf(scene).map((n) => n.id) });
  onSelection(selection.get());
  return <SelectionList scene={scene} selection={selection} />;
}

it.each(['locked', 'member', 'hidden'])('leaves the selection alone when the %s row is clicked or entered', (name) => {
  const scene = sceneOf();
  let selected: readonly string[] = [];
  render(<List scene={scene} onSelection={(ids) => { selected = ids; }} />);
  fireEvent.click(screen.getByText('start'));
  expect(selected).toEqual(['start']);
  const row = screen.getByText(name).closest<HTMLElement>('[aria-disabled]');
  expect(row?.getAttribute('aria-disabled')).toBe('true');
  fireEvent.click(screen.getByText(name));
  fireEvent.keyDown(screen.getByText(name), { key: 'Enter' });
  expect(selected).toEqual(['start']);
});

it.each([
  ['locked', (scene: StoatScene, id: string) => scene.setLocked(asNodeId(id), false)],
  ['hidden', (scene: StoatScene, id: string) => scene.setHidden(asNodeId(id), false)],
] as const)('selects the %s row once its box can be selected again', (name, free) => {
  const scene = sceneOf();
  let selected: readonly string[] = [];
  const view = render(<List scene={scene} onSelection={(ids) => { selected = ids; }} />);
  act(() => free(scene, name));
  view.rerender(<List scene={scene} onSelection={(ids) => { selected = ids; }} />);
  const row = screen.getByRole('option', { name });
  expect(row.getAttribute('aria-disabled')).not.toBe('true');
  fireEvent.click(row);
  expect(selected).toEqual([name]);
});
