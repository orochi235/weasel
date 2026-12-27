import { cleanup, fireEvent, render, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act } from 'react';
import { Stoat } from './Stoat';

type At = { x: number; y: number };
interface SavedNode {
  id: string;
  parent?: string;
  pose: At;
  data?: { text?: string };
}

const held = vi.hoisted(() => ({
  file: null as Blob | null,
  guides: null as null | ReturnType<typeof import('@weasel-js/guides').useGuides>,
}));
vi.mock('@weasel-js/storage', async (original) => ({
  ...await original<typeof import('@weasel-js/storage')>(), downloadBlob: (blob: Blob) => { held.file = blob; },
}));
// The store Stoat's rulers write to, which its guides layer and snap source read.
vi.mock('@weasel-js/guides', async (original) => {
  const real = await original<typeof import('@weasel-js/guides')>();
  return { ...real, useGuides: () => (held.guides = real.useGuides()) };
});

// Each test mounts the whole editor and drags in it: about a second of rendering alone, and over the default 5 s on a
// fleet node that is also running the gate and the browser tests.
vi.setConfig({ testTimeout: 20_000 });

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  localStorage.clear();
});

/** Stoat at 100%, where the first page's units are the main canvas's CSS pixels. */
function atHome() {
  const view = render(<Stoat />);
  const canvas = view.container.querySelector<HTMLCanvasElement>('.stoat-stage canvas')!;
  const button = (name: string | RegExp) => view.getByRole('button', { name });
  fireEvent.click(button('100%'));
  const pointer = (type: 'pointerDown' | 'pointerMove' | 'pointerUp', at: At) => fireEvent[type](canvas, {
    pointerId: 1, pointerType: 'mouse', isPrimary: true, button: type === 'pointerMove' ? -1 : 0,
    buttons: type === 'pointerUp' ? 0 : 1, clientX: at.x, clientY: at.y,
  });
  const drag = (from: At, to: At) => {
    pointer('pointerDown', from);
    for (let i = 1; i <= 5; i++) {
      pointer('pointerMove', { x: from.x + ((to.x - from.x) * i) / 5, y: from.y + ((to.y - from.y) * i) / 5 });
    }
    pointer('pointerUp', to);
  };
  const click = (at: At) => {
    pointer('pointerDown', at);
    pointer('pointerUp', at);
  };
  const showRulers = async () => {
    const bar = within(view.getByRole('menubar', { name: 'Menu bar' }));
    fireEvent.pointerDown(bar.getByRole('menuitem', { name: 'View' }));
    fireEvent.click(within(await view.findByRole('menu')).getByRole('menuitemcheckbox', { name: /^Show rulers/ }));
    await waitFor(() => expect(view.queryByRole('menu')).toBeNull());
  };
  const saved = async () => {
    fireEvent.click(button('Save'));
    return (JSON.parse(await held.file!.text()) as { scene: { nodes: SavedNode[] } }).scene.nodes;
  };
  return { button, drag, click, showRulers, saved };
}

it('keeps the guides, and the snap to them, while the rulers are hidden, and makes no guide off a hidden ruler', async () => {
  const { drag, showRulers, saved } = atHome();
  const OFF_THE_LEFT_RULER = [{ x: 5, y: 150 }, { x: 57, y: 150 }] as const;
  await showRulers();
  drag(...OFF_THE_LEFT_RULER);
  const made = held.guides!.getGuides();
  expect(made).toHaveLength(1);
  // A place off the grid's 20-unit lines, so only the guide can bring an edge there.
  act(() => {
    held.guides!.removeGuide(made[0]!.id);
    held.guides!.addGuide({ id: 'g', axis: 'x', offset: 57 });
  });
  await showRulers();
  drag(...OFF_THE_LEFT_RULER);
  expect(held.guides!.getGuides().map((guide) => guide.id)).toEqual(['g']);
  // Start's left edge goes from 40 to 55, and the guide takes it the rest of the way.
  drag({ x: 100, y: 60 }, { x: 115, y: 60 });
  expect((await saved()).find((node) => node.id === 'start')!.pose.x).toBeCloseTo(57);
});

it.each([
  ['the group the canvas has entered', true, 'group', { x: 210, y: 30 }],
  ['the page with no group entered', false, 'page-1', { x: 0, y: 0 }],
])('draws a box into %s, where it was drawn', async (_where, enter, parent, frame) => {
  const { button, click, drag, saved } = atHome();
  if (enter) {
    const ON_WORK = { x: 233, y: 53 };
    click(ON_WORK);
    click(ON_WORK);
  }
  fireEvent.click(button(/^Box/));
  // In the gap between Work and Done, on the grid.
  drag({ x: 360, y: 60 }, { x: 380, y: 80 });
  const nodes = await saved();
  const label = nodes.find((node) => node.data?.text === 'Drawn');
  const box = nodes.find((node) => node.id === label?.parent)!;
  expect(box.parent).toBe(parent);
  expect(box.pose.x).toBeCloseTo(360 - frame.x);
  expect(box.pose.y).toBeCloseTo(60 - frame.y);
});
