import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { asNodeId, createScene, type Scene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { useSelection } from '@weasel-js/editing';
import type { StoatData, StoatLayer } from './model';
import { SelectionList, listedOf } from './SelectionList';

type StoatScene = Scene<StoatData, StoatLayer>;

const box = { role: 'box', fill: { paint: { color: '#000' } }, stroke: { paint: { color: '#000' }, width: 1 } } as const;
const pose = { x: 0, y: 0, width: 10, height: 10 };

function List({ scene, onSelection }: { scene: StoatScene; onSelection(ids: readonly NodeId[]): void }) {
  const selection = useSelection({ scene, mode: 'multiple', order: () => listedOf(scene).map((n) => n.id) });
  onSelection(selection.get());
  return <SelectionList scene={scene} selection={selection} pages={[]} />;
}

/** The list over boxes one to five, the third locked, the fourth hidden, and a locked group holding `member` last. */
function mount() {
  const scene = createScene<StoatData, StoatLayer>({
    systemLayers: [{ id: 'boxes' }],
    initial: ['one', 'two', 'locked', 'hidden', 'five'].map((id) => (
      { id: asNodeId(id), kind: 'mark' as const, layer: 'boxes', pose, data: box }
    )),
  });
  scene.setLocked(asNodeId('locked'), true);
  scene.setHidden(asNodeId('hidden'), true);
  const group = scene.add({ id: asNodeId('crew'), kind: 'group', layer: 'boxes', pose, data: { role: 'group' } });
  scene.add({ id: asNodeId('member'), parent: group, kind: 'mark', layer: 'boxes', pose, data: box });
  scene.setLocked(group, true);
  let selected: readonly NodeId[] = [];
  render(<List scene={scene} onSelection={(ids) => { selected = ids; }} />);
  const rowOf = (name: string) => screen.getByText(name).closest<HTMLElement>('[tabindex]')!;
  const shift = (key: string) => fireEvent.keyDown(document.activeElement!, { key, shiftKey: true });
  const click = (name: string) => {
    rowOf(name).focus();
    fireEvent.click(rowOf(name));
  };
  const enter = (name: string) => {
    rowOf(name).focus();
    fireEvent.keyDown(rowOf(name), { key: 'Enter' });
  };
  return { shift, click, enter, rowOf, selected: () => [...selected].sort() };
}

it('extends the selection with Shift and the arrows, Home, and End, leaving hidden and locked rows out', () => {
  const { shift, click, selected } = mount();
  click('two');
  shift('ArrowDown');
  expect(selected()).toEqual(['two']);
  shift('ArrowDown');
  shift('ArrowDown');
  expect(selected()).toEqual(['five', 'two']);
  shift('ArrowUp');
  shift('ArrowUp');
  shift('ArrowUp');
  expect(selected()).toEqual(['two']);
  shift('Home');
  expect(selected()).toEqual(['one', 'two']);
  shift('End');
  expect(selected()).toEqual(['five', 'two']);
});

it('leaves the selection alone when a range holds only rows the scene will not select', () => {
  const { shift, click, selected } = mount();
  click('one');
  // A declined click still moves the range's anchor, so the range below runs from the locked row to the hidden one.
  click('locked');
  shift('ArrowDown');
  expect(selected()).toEqual(['one']);
});

it('ranges a Shift-click or Shift+Space onto a row the scene will not select over the rows between it will', () => {
  const { click, rowOf, selected } = mount();
  click('one');
  fireEvent.click(rowOf('hidden'), { shiftKey: true });
  expect(selected()).toEqual(['one', 'two']);
  click('five');
  rowOf('locked').focus();
  fireEvent.keyDown(rowOf('locked'), { key: ' ', shiftKey: true });
  expect(selected()).toEqual(['five']);
  click('two');
  rowOf('member').focus();
  fireEvent.keyDown(rowOf('member'), { key: ' ', shiftKey: true });
  expect(selected()).toEqual(['five', 'two']);
});

for (const name of ['locked', 'hidden', 'member']) {
  it(`leaves the selection alone when the ${name} row is clicked or entered, and marks it disabled`, () => {
    const { click, enter, rowOf, selected } = mount();
    click('one');
    click(name);
    expect(selected()).toEqual(['one']);
    enter(name);
    expect(selected()).toEqual(['one']);
    expect(rowOf(name).closest('[aria-disabled]')?.getAttribute('aria-disabled')).toBe('true');
  });
}

/** The list over five plain boxes, a to e, pressed as a pointer presses: down, focus, then the click. */
function mountPlain() {
  const scene = createScene<StoatData, StoatLayer>({
    systemLayers: [{ id: 'boxes' }],
    initial: ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id: asNodeId(id), kind: 'mark' as const, layer: 'boxes', pose, data: box })),
  });
  let selected: readonly NodeId[] = [];
  render(<List scene={scene} onSelection={(ids) => { selected = ids; }} />);
  const rowOf = (name: string) => screen.getByText(name).closest<HTMLElement>('[tabindex]')!;
  const press = (name: string, shiftKey = false) => {
    fireEvent.pointerDown(rowOf(name), { pointerId: 1, button: 0, shiftKey });
    rowOf(name).focus();
    fireEvent.click(rowOf(name), { shiftKey });
  };
  const shift = (key: string) => fireEvent.keyDown(document.activeElement!, { key, shiftKey: true });
  return { press, shift, selected: () => [...selected].sort() };
}

it('ranges Shift+Down from the row first clicked, after a Shift+click', () => {
  const { press, shift, selected } = mountPlain();
  press('a');
  press('c', true);
  expect(selected()).toEqual(['a', 'b', 'c']);
  shift('ArrowDown');
  expect(selected()).toEqual(['a', 'b', 'c', 'd']);
});

it('ranges Shift+Up from the row first clicked, after a Shift+click upward', () => {
  const { press, shift, selected } = mountPlain();
  press('d');
  press('b', true);
  expect(selected()).toEqual(['b', 'c', 'd']);
  shift('ArrowUp');
  expect(selected()).toEqual(['a', 'b', 'c', 'd']);
});

it('ranges a Shift+click from the anchor of the Shift+Down before it', () => {
  const { press, shift, selected } = mountPlain();
  press('b');
  shift('ArrowDown');
  shift('ArrowDown');
  expect(selected()).toEqual(['b', 'c', 'd']);
  press('a', true);
  expect(selected()).toEqual(['a', 'b']);
});
