import '@weasel-js/theme/tokens.css';
import './Stoat.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { asNodeId } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { useSelection } from '@weasel-js/editing';
import { createBlankScene } from './document';
import { listSelectable } from './listReach';
import { SelectionList, listedOf } from './SelectionList';

// A real press focuses its row on pointerdown, before it clicks; whether that focus moves the range's anchor is the
// browser's answer, not jsdom's.

afterEach(cleanup);

const box = { role: 'box', fill: { paint: { color: '#000' } }, stroke: { paint: { color: '#000' }, width: 1 } } as const;
const pose = { x: 0, y: 0, width: 10, height: 10 };

type StoatScene = ReturnType<typeof createBlankScene>;

/** The list under the selection Chapter 36 gives it. */
function List({ scene, onSelection }: { scene: StoatScene; onSelection(ids: readonly NodeId[]): void }) {
  const selection = useSelection({
    scene, mode: 'multiple', order: () => listSelectable(scene, null, listedOf(scene).map((n) => n.id)),
  });
  onSelection(selection.get());
  return <SelectionList scene={scene} selection={selection} pages={[]} />;
}

/** The list over four boxes, a to d. */
function mount() {
  const scene = createBlankScene(['a', 'b', 'c', 'd'].map((id) => (
    { id: asNodeId(id), kind: 'mark', layer: 'boxes', pose, data: box }
  )));
  let selected: readonly NodeId[] = [];
  render(<List scene={scene} onSelection={(ids) => { selected = ids; }} />);
  return {
    row: (name: string) => screen.getByText(name).closest<HTMLElement>('[role="option"]')!,
    selected: () => [...selected].sort(),
  };
}

const shiftClick = async (el: HTMLElement) => {
  await userEvent.keyboard('{Shift>}');
  await userEvent.click(el);
  await userEvent.keyboard('{/Shift}');
};

it('shrinks a Shift-click range toward the clicked row with Shift+Up', async () => {
  const { row, selected } = mount();
  await userEvent.click(row('b'));
  await shiftClick(row('d'));
  await expect.poll(selected).toEqual(['b', 'c', 'd']);
  expect(document.activeElement).toBe(row('d'));
  await userEvent.keyboard('{Shift>}{ArrowUp}{/Shift}');
  await expect.poll(selected).toEqual(['b', 'c']);
});

it('ranges a Shift-click after Shift+Down from the row the range started at', async () => {
  const { row, selected } = mount();
  await userEvent.click(row('b'));
  await userEvent.keyboard('{Shift>}{ArrowDown}{ArrowDown}{/Shift}');
  await expect.poll(selected).toEqual(['b', 'c', 'd']);
  await shiftClick(row('a'));
  await expect.poll(selected).toEqual(['a', 'b']);
  await userEvent.keyboard('{Shift>}{ArrowDown}{/Shift}');
  await expect.poll(selected).toEqual(['b']);
});
