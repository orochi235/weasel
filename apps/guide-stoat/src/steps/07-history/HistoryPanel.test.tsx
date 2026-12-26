import { act, render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { asNodeId, createScene, type RectPose } from '@weasel-js/core';
import type { StoatData, StoatLayer } from '../05-tree/model';
import { addBox } from './edits';
import { HistoryPanel } from './HistoryPanel';

function sceneWithStart() {
  const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
  scene.add({
    id: asNodeId('start'), kind: 'mark', layer: 'boxes', pose: { x: 40, y: 40, width: 120, height: 80 },
    data: { role: 'box', fill: { paint: { color: '#9ecae1' } }, stroke: { paint: { color: '#3182bd' }, width: 2 } },
  });
  scene.history.clear();
  return scene;
}

const rows = () => within(screen.getByRole('listbox', { name: 'History' })).getAllByRole('option');
const labels = () => rows().map((row) => row.textContent);
const current = () => rows().findIndex((row) => row.getAttribute('aria-selected') === 'true');
const lastStep = () => screen.getByLabelText('Last step').textContent;

it('follows every push with no parent rendering it again, two with the same label included', () => {
  const scene = sceneWithStart();
  render(<HistoryPanel scene={scene} />);
  act(() => addBox(scene));
  act(() => addBox(scene));
  expect(labels()).toEqual(['Earliest retained state', 'Add box', 'Add box']);
  expect(current()).toBe(2);
  expect(lastStep()).toBe('Last step: push: Add box');
});

it('starts a new scene at none, and then follows only that scene', () => {
  const first = sceneWithStart();
  const second = sceneWithStart();
  const view = render(<HistoryPanel scene={first} />);
  act(() => addBox(first));
  expect(lastStep()).toBe('Last step: push: Add box');
  view.rerender(<HistoryPanel scene={second} />);
  expect(lastStep()).toBe('Last step: none');
  expect(labels()).toEqual(['Earliest retained state']);
  act(() => addBox(first));
  expect(lastStep()).toBe('Last step: none');
  expect(labels()).toEqual(['Earliest retained state']);
  act(() => addBox(second));
  expect(labels()).toEqual(['Earliest retained state', 'Add box']);
  expect(lastStep()).toBe('Last step: push: Add box');
});
