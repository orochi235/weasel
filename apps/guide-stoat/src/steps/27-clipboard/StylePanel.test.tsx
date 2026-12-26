import { act, cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Scene } from '@weasel-js/core';
import { ID, STOAT_SCENE } from './document';
import type { StoatData, StoatLayer } from './model';
import { Stoat } from './Stoat';

// Stoat makes its scene inside; the test reads it by the options it was made from.
const made = vi.hoisted(() => ({ scenes: new Map<unknown, unknown>() }));
vi.mock('@weasel-js/core', async (real) => {
  const core = await real<typeof import('@weasel-js/core')>();
  const realUseScene = core.useScene as (options: unknown) => unknown;
  const useScene = (options: unknown) => {
    const scene = realUseScene(options);
    made.scenes.set(options, scene);
    return scene;
  };
  return { ...core, useScene };
});

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  made.scenes.clear();
  localStorage.clear();
});

function mount() {
  const view = render(<Stoat />);
  const scene = made.scenes.get(STOAT_SCENE) as Scene<StoatData, StoatLayer>;
  const fillOf = (id: typeof ID.start) => {
    const data = scene.get(id)?.data;
    return data?.role === 'box' ? data.fill.paint : undefined;
  };
  const select = (id: typeof ID.start) => act(() => scene.setSelection([id]));
  /** The open Fill editor, opening it first if it is shut. An open popover hides the page from role queries. */
  const fillEditor = async () => {
    const open = view.queryByRole('dialog', { name: 'Fill editor' });
    if (open) return within(open);
    const style = within(view.getByRole('group', { name: 'Style', hidden: true }));
    fireEvent.click(style.getByRole('button', { name: 'Fill', hidden: true }));
    return within(await view.findByRole('dialog', { name: 'Fill editor' }));
  };
  return { scene, fillOf, select, fillEditor };
}

it('drops a paint preview unkept when the selection changes under it', async () => {
  const { scene, fillOf, select, fillEditor } = mount();
  // Start and Work are both solid, so one color field would serve either.
  select(ID.start);
  const before = { start: fillOf(ID.start), work: fillOf(ID.work), entries: scene.historyEntries().length };
  const field = (await fillEditor()).getByLabelText('Fill');
  fireEvent.input(field, { target: { value: '#00ff00' } });

  select(ID.work);
  // The end of the edit the old field would have heard: a run still open would commit here, to Start.
  fireEvent.blur(field);

  expect(scene.historyEntries()).toHaveLength(before.entries);
  expect(fillOf(ID.start)).toEqual(before.start);
  expect(fillOf(ID.work)).toEqual(before.work);
});

it("seeds a box's gradient from its own paint, not from another box's", async () => {
  const { fillOf, select, fillEditor } = mount();
  select(ID.done);
  fireEvent.click((await fillEditor()).getByRole('radio', { name: 'Solid' }));
  expect(fillOf(ID.done)?.kind ?? 'solid').toBe('solid');

  select(ID.start);
  fireEvent.click((await fillEditor()).getByRole('radio', { name: 'Linear' }));
  const fill = JSON.stringify(fillOf(ID.start));
  expect(fillOf(ID.start)?.kind).toBe('linear-gradient');
  expect(fill).toContain('9ecae1');
  expect(fill).not.toContain('fdd0a2');
});
