import { fireEvent, render, screen, within } from '@testing-library/react';
import { createScene, type RectPose } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { createSelection } from '@weasel-js/editing';
import type { StoatData, StoatLayer } from '../05-tree/model';
import { groupMembersOf, groupSelection } from './groups';
import { expect, it } from 'vitest';
import { Stoat } from './Stoat';

it('disables Ungroup while a member of the selected group is locked', () => {
  render(<Stoat />);
  const button = (name: string) => screen.getByRole('button', { name });
  const boxes = screen.getByRole('listbox', { name: 'Boxes' });
  fireEvent.click(within(boxes).getByRole('option', { name: 'Group (Work, Done)' }));
  expect(button('Ungroup')).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Lock work' }));
  expect(within(boxes).getByRole('option', { name: 'Group (Work, Done)' })).toHaveAttribute('aria-selected', 'true');
  expect(button('Ungroup')).toBeDisabled();
});

const BOX: StoatData = { role: 'box', fill: { paint: { color: '#fff' } }, stroke: { paint: { color: '#000' }, width: 1 } };

function layeredScene() {
  const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
  const backdrop = scene.add({ kind: 'mark', layer: 'backdrop', pose: { x: 0, y: 0, width: 600, height: 300 }, data: { role: 'backdrop', fill: { paint: { color: '#eee' } } } });
  const box = scene.add({ kind: 'mark', layer: 'boxes', pose: { x: 20, y: 20, width: 100, height: 60 }, data: BOX });
  return { scene, backdrop, box };
}

it('groups an unlocked backdrop alone on its own layer', () => {
  const { scene, backdrop } = layeredScene();
  const selection = createSelection(scene, () => ({ mode: 'multiple' }));
  selection.set([backdrop]);
  expect(groupMembersOf(scene, [backdrop])?.layer).toBe('backdrop');
  groupSelection(scene, selection);
  const group = scene.get(selection.get()[0] as NodeId)!;
  expect(group.kind).toBe('group');
  expect(group.layer).toBe('backdrop');
  expect(scene.get(backdrop)!.parent).toBe(group.id);
});

it('refuses a backdrop selected with a box, since they share no layer', () => {
  const { scene, backdrop, box } = layeredScene();
  expect(groupMembersOf(scene, [backdrop, box])).toBeNull();
  const selection = createSelection(scene, () => ({ mode: 'multiple' }));
  selection.set([backdrop, box]);
  expect(() => groupSelection(scene, selection)).not.toThrow();
  expect(scene.get(box)!.parent ?? null).toBeNull();
});

it('refuses a locked member', () => {
  const { scene, box } = layeredScene();
  const other = scene.add({ kind: 'mark', layer: 'boxes', pose: { x: 200, y: 20, width: 100, height: 60 }, data: BOX });
  expect(groupMembersOf(scene, [box, other])).not.toBeNull();
  scene.setLocked(other, true);
  expect(groupMembersOf(scene, [box, other])).toBeNull();
});
