import { act, fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { asNodeId, useEnteredGroup, type NodeId } from '@weasel-js/core';
import { useSelection } from '@weasel-js/editing';
import { listSelectable } from '../36-large/listReach';
import { createBlankScene } from './document';
import { SelectionList, listedOf } from './SelectionList';

type StoatScene = ReturnType<typeof createBlankScene>;

const box = { role: 'box', fill: { paint: { color: '#000' } }, stroke: { paint: { color: '#000' }, width: 1 } } as const;
const pose = { x: 0, y: 0, width: 10, height: 10 };

/** The list with Stoat's selection: a range walks the rows a click would select. */
function List({ scene, onSelection }: { scene: StoatScene; onSelection(ids: readonly NodeId[]): void }) {
  const entered = useEnteredGroup(scene);
  const selection = useSelection({
    scene, mode: 'multiple', order: () => listSelectable(scene, entered.get(), listedOf(scene).map((n) => n.id)),
  });
  onSelection(selection.get());
  return <SelectionList scene={scene} selection={selection} pages={[]} />;
}

/** The list over `one`, a group `g` holding `two`, `locked`, and `four`, and `five` after it, `locked` locked. */
function mount() {
  const g = asNodeId('g');
  const mark = (id: string, parent?: NodeId) => ({
    id: asNodeId(id), kind: 'mark' as const, layer: 'boxes' as const, pose, data: box, ...(parent ? { parent } : {}),
  });
  const scene = createBlankScene([
    mark('one'),
    { id: g, kind: 'group', layer: 'boxes', pose, data: { role: 'group' } },
    mark('two', g), mark('locked', g), mark('four', g),
    mark('five'),
  ]);
  scene.setLocked(asNodeId('locked'), true);
  let selected: readonly NodeId[] = [];
  render(<List scene={scene} onSelection={(ids) => { selected = ids; }} />);
  const row = (name: string) => screen.getByText(name).closest<HTMLElement>('[tabindex]')!;
  // A plain click focuses its row, as a press does; a Shift-click leaves focus, and so the range's anchor, alone.
  const click = (name: string, shiftKey = false) => {
    if (!shiftKey) row(name).focus();
    fireEvent.click(row(name), { shiftKey });
  };
  const shift = (key: string) => fireEvent.keyDown(document.activeElement!, { key, shiftKey: true });
  const disabled = (name: string) => row(name).getAttribute('aria-disabled') === 'true';
  return { scene, g, click, shift, disabled, selected: () => [...selected].sort() };
}

it('extends the selection by key, Shift with Down, Home, or End, leaving a locked row out', () => {
  const { click, shift, selected } = mount();
  click('two');
  shift('ArrowDown');
  expect(selected()).toEqual(['two']);
  shift('ArrowDown');
  expect(selected()).toEqual(['four', 'two']);
  shift('End');
  expect(selected()).toEqual(['five', 'four', 'two']);
  // The group's row takes its members with it, so `two`, inside it, is not selected apart from it.
  shift('Home');
  expect(selected()).toEqual(['g', 'one']);
});

it('declines a row outside the entered group, by click, by Shift-click, and by key', () => {
  const { scene, g, click, shift, disabled, selected } = mount();
  act(() => useEnteredGroup(scene).enter(g));
  expect(disabled('one')).toBe(true);
  expect(disabled('five')).toBe(true);
  expect(disabled('two')).toBe(false);
  click('one');
  expect(selected()).toEqual([]);
  click('two');
  click('five', true);
  expect(selected()).toEqual(['two']);
  click('four', true);
  expect(selected()).toEqual(['four', 'two']);
  // A Shift-click keeps the range's anchor where the plain click set it, `two`, so a range by key runs from there: to
  // the end it passes `locked` and `five`, out of reach, and to the start only rows out of reach.
  shift('End');
  expect(selected()).toEqual(['four', 'two']);
  shift('Home');
  expect(selected()).toEqual(['two']);
  // Leaving the group gives the rows back.
  act(() => useEnteredGroup(scene).leaveAll());
  expect(disabled('one')).toBe(false);
  click('one');
  expect(selected()).toEqual(['one']);
});
