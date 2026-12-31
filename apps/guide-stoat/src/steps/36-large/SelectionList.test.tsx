import { act, fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { asNodeId } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { useSelection } from '@weasel-js/editing';
import { labelData } from '../26-text/label';
import { createBlankScene } from './document';
import { listSelectable } from './listReach';
import { SelectionList, listedOf, nameOf } from './SelectionList';

const box = { role: 'box', fill: { paint: { color: '#000' } }, stroke: { paint: { color: '#000' }, width: 1 } } as const;
const pose = { x: 0, y: 0, width: 10, height: 10 };

/** The list under Stoat's selection, whose range walks only the rows a click would select. */
function List({ scene, onSelection }: { scene: ReturnType<typeof createBlankScene>; onSelection(ids: readonly NodeId[]): void }) {
  const selection = useSelection({
    scene, mode: 'multiple', order: () => listSelectable(scene, null, listedOf(scene).map((n) => n.id)),
  });
  onSelection(selection.get());
  return <SelectionList scene={scene} selection={selection} pages={[]} />;
}

/** The list over a box for each of `ids`, `locked` locked. */
function mount(ids = ['one', 'two', 'locked', 'four'], locked: string | null = 'locked') {
  const scene = createBlankScene(ids.map((id) => (
    { id: asNodeId(id), kind: 'mark', layer: 'boxes', pose, data: box }
  )));
  if (locked !== null) scene.setLocked(asNodeId(locked), true);
  let selected: readonly NodeId[] = [];
  render(<List scene={scene} onSelection={(ids) => { selected = ids; }} />);
  const rowOf = (name: string) => screen.getByText(name).closest<HTMLElement>('[tabindex]')!;
  const shift = (key: string) => fireEvent.keyDown(document.activeElement!, { key, shiftKey: true });
  // A press focuses its row before it clicks, with the same modifiers held.
  const click = (name: string, shiftKey = false) => {
    fireEvent.pointerDown(rowOf(name), { shiftKey });
    act(() => { rowOf(name).focus(); });
    fireEvent.click(rowOf(name), { shiftKey });
  };
  return { shift, click, rowOf, selected: () => [...selected].sort() };
}

it('extends and shrinks the selection with Shift and the arrows, leaving a locked row out', () => {
  const { shift, click, selected } = mount();
  click('one');
  shift('ArrowDown');
  expect(selected()).toEqual(['one', 'two']);
  shift('ArrowDown');
  expect(selected()).toEqual(['one', 'two']);
  shift('ArrowDown');
  expect(selected()).toEqual(['four', 'one', 'two']);
  shift('ArrowUp');
  shift('ArrowUp');
  shift('ArrowUp');
  expect(selected()).toEqual(['one']);
});

it('keeps the range anchor from a click through a Shift-click, so Shift+Up shrinks the range toward it', () => {
  const { click, shift, selected } = mount(['a', 'b', 'c', 'd'], null);
  click('b');
  click('d', true);
  expect(selected()).toEqual(['b', 'c', 'd']);
  shift('ArrowUp');
  expect(selected()).toEqual(['b', 'c']);
});

it('ranges a Shift-click after Shift+Down from the same anchor', () => {
  const { click, shift, selected } = mount(['a', 'b', 'c', 'd'], null);
  click('b');
  shift('ArrowDown');
  shift('ArrowDown');
  expect(selected()).toEqual(['b', 'c', 'd']);
  click('a', true);
  expect(selected()).toEqual(['a', 'b']);
});

it("leaves the selection alone when a locked box's row is clicked", () => {
  const { click, selected } = mount();
  click('one');
  click('locked');
  expect(selected()).toEqual(['one']);
  expect(screen.getByText('locked').closest('[aria-disabled]')?.getAttribute('aria-disabled')).toBe('true');
});

it('ranges a Shift-click onto a locked row over the rows between it would select, as Shift+End does', () => {
  const { click, shift, selected } = mount(['start', 'one', 'later', 'end'], 'later');
  click('start');
  click('later', true);
  expect(selected()).toEqual(['one', 'start']);
  click('start');
  shift('End');
  expect(selected()).toEqual(['end', 'one', 'start']);
});

it('ranges Shift+Space on a locked row over the rows between it would select', () => {
  const { click, rowOf, selected } = mount(['start', 'one', 'later', 'end'], 'later');
  click('start');
  act(() => { rowOf('later').focus(); });
  fireEvent.keyDown(rowOf('later'), { key: ' ', shiftKey: true });
  expect(selected()).toEqual(['one', 'start']);
});

it('changes nothing for a Shift-click onto a locked row next to the anchor', () => {
  const { click, selected } = mount(['start', 'later'], 'later');
  click('start');
  click('later', true);
  expect(selected()).toEqual(['start']);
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
