import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { asNodeId, type NodeId } from '@weasel-js/core';
import { useSelection } from '@weasel-js/editing';
import { labelData } from '../26-text/label';
import { createBlankScene } from './document';
import { SelectionList, listedOf, nameOf } from './SelectionList';

const box = { role: 'box', fill: { paint: { color: '#000' } }, stroke: { paint: { color: '#000' }, width: 1 } } as const;
const pose = { x: 0, y: 0, width: 10, height: 10 };

function List({ scene, onSelection }: { scene: ReturnType<typeof createBlankScene>; onSelection(ids: readonly NodeId[]): void }) {
  const selection = useSelection({ scene, mode: 'multiple', order: () => listedOf(scene).map((n) => n.id) });
  onSelection(selection.get());
  return <SelectionList scene={scene} selection={selection} pages={[]} />;
}

/** The list over four boxes, the third locked. */
function mount() {
  const scene = createBlankScene(['one', 'two', 'locked', 'four'].map((id) => (
    { id: asNodeId(id), kind: 'mark', layer: 'boxes', pose, data: box }
  )));
  scene.setLocked(asNodeId('locked'), true);
  let selected: readonly NodeId[] = [];
  render(<List scene={scene} onSelection={(ids) => { selected = ids; }} />);
  const shift = (key: string) => fireEvent.keyDown(document.activeElement!, { key, shiftKey: true });
  const click = (name: string) => {
    const row = screen.getByText(name).closest<HTMLElement>('[tabindex]')!;
    row.focus();
    fireEvent.click(row);
  };
  return { shift, click, selected: () => selected };
}

it('extends and shrinks the selection with Shift and the arrows, leaving a locked row out', () => {
  const { shift, click, selected } = mount();
  click('one');
  shift('ArrowDown');
  // The range's anchor goes last, where the selection's Shift+click ranges from.
  expect(selected()).toEqual(['two', 'one']);
  shift('ArrowDown');
  expect(selected()).toEqual(['two', 'one']);
  shift('ArrowDown');
  expect(selected()).toEqual(['two', 'four', 'one']);
  shift('ArrowUp');
  shift('ArrowUp');
  shift('ArrowUp');
  expect(selected()).toEqual(['one']);
});

it("leaves the selection alone when a locked box's row is clicked", () => {
  const { click, selected } = mount();
  click('one');
  click('locked');
  expect(selected()).toEqual(['one']);
  expect(screen.getByText('locked').closest('[aria-disabled]')?.getAttribute('aria-disabled')).toBe('true');
});

it('names a group by its boxes, leaving out a link grouped with them', () => {
  const scene = createBlankScene([
    { id: asNodeId('g'), kind: 'group', layer: 'boxes', pose, data: { role: 'group' } },
    { id: asNodeId('a'), parent: asNodeId('g'), kind: 'mark', layer: 'boxes', pose, data: box },
    { id: asNodeId('b'), parent: asNodeId('g'), kind: 'mark', layer: 'boxes', pose, data: box },
    {
      id: asNodeId('link'), parent: asNodeId('g'), kind: 'mark', layer: 'boxes', pose,
      data: { role: 'link', stroke: { paint: { color: '#000' }, width: 1 } },
    },
  ]);
  expect(nameOf(scene, scene.get(asNodeId('g'))!)).toBe('Group (a, b)');
});

it('names a box by its id when its label is empty or only spaces', () => {
  const label = (id: string, parent: string, text: string) => ({
    id: asNodeId(id), parent: asNodeId(parent), kind: 'mark' as const, layer: 'boxes' as const, pose, data: labelData(text),
  });
  const scene = createBlankScene([
    { id: asNodeId('empty'), kind: 'mark', layer: 'boxes', pose, data: box },
    label('empty-label', 'empty', ''),
    { id: asNodeId('blank'), kind: 'mark', layer: 'boxes', pose, data: box },
    label('blank-label', 'blank', ' \t '),
    { id: asNodeId('named'), kind: 'mark', layer: 'boxes', pose, data: box },
    label('named-label', 'named', 'Start'),
  ]);
  expect(nameOf(scene, scene.get(asNodeId('empty'))!)).toBe('empty');
  expect(nameOf(scene, scene.get(asNodeId('blank'))!)).toBe('blank');
  expect(nameOf(scene, scene.get(asNodeId('named'))!)).toBe('Start');
});
