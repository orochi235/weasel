import { act, fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { asNodeId, useEnteredGroup } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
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
  // A plain click focuses its row, as a press does; a Shift-click here leaves focus alone.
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

it('declines a row outside the entered group by click, and ranges over it by Shift-click and by key', () => {
  const { scene, g, click, shift, disabled, selected } = mount();
  act(() => useEnteredGroup(scene).enter(g));
  expect(disabled('one')).toBe(true);
  expect(disabled('five')).toBe(true);
  expect(disabled('two')).toBe(false);
  click('one');
  expect(selected()).toEqual([]);
  click('two');
  // A Shift-click on a row out of reach still ends a range: the rows between in reach.
  click('five', true);
  expect(selected()).toEqual(['four', 'two']);
  click('four', true);
  expect(selected()).toEqual(['four', 'two']);
  // A range by key runs from the anchor the Shift-clicks kept, `two`: to the end it takes `four` and passes `five`, out
  // of reach, and to the start it passes the rows before `two`, none of them in reach.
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
