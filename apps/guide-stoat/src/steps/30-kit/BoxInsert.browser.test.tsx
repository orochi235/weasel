import { fireEvent } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { atHome, eachOnCleanPage, type At } from './Stoat.fixture';

const disk = vi.hoisted(() => ({ file: null as Blob | null }));
vi.mock('@weasel-js/storage', async (original) => ({
  ...await original<typeof import('@weasel-js/storage')>(),
  downloadBlob: (blob: Blob) => { disk.file = blob; },
}));

interface SavedNode {
  id: string;
  parent?: string;
  pose: At;
  data?: { text?: string };
}

eachOnCleanPage(page);

/** The group's corner on the first page, which is at the world's origin. */
const GROUP: At = { x: 210, y: 30 };

it.each([
  ['the group the canvas has entered', true, 'group', GROUP],
  ['the page with no group entered', false, 'page-1', { x: 0, y: 0 }],
])('puts a drawn box and a stencil in %s, where they were drawn', async (_where, enter, parent, frame) => {
  const { button, view, drag, enterGroup, entries } = await atHome();
  const saved = async () => {
    disk.file = null;
    fireEvent.click(button('Save'));
    await expect.poll(() => disk.file).not.toBeNull();
    return (JSON.parse(await disk.file!.text()) as { scene: { nodes: SavedNode[] } }).scene.nodes;
  };
  /** The box whose label reads `text`. */
  const boxOf = (nodes: SavedNode[], text: string) => {
    const label = nodes.find((n) => n.data?.text === text);
    return nodes.find((n) => n.id === label?.parent);
  };
  if (enter) await enterGroup();
  const before = entries();
  fireEvent.click(button(/^Box/));
  // In the gap between Work and Done. Ctrl holds snapping off.
  drag({ x: 351, y: 51 }, { x: 389, y: 89 }, { ctrlKey: true });
  await expect.poll(entries).toEqual([...before, 'Draw box']);
  const drawn = boxOf(await saved(), 'Drawn')!;
  expect(drawn.parent).toBe(parent);
  expect(drawn.pose.x).toBeCloseTo(351 - frame.x, 0);
  expect(drawn.pose.y).toBeCloseTo(51 - frame.y, 0);
  fireEvent.click(button('Undo'));
  await expect.poll(async () => boxOf(await saved(), 'Drawn')).toBeUndefined();

  // A click on a stencil puts its 120 by 80 box in the middle of the 560 by 320 view.
  fireEvent.click(view.getByRole('gridcell', { name: 'Note' }));
  await expect.poll(async () => boxOf(await saved(), 'Note')?.parent).toBe(parent);
  const note = boxOf(await saved(), 'Note')!;
  expect(note.pose.x).toBeCloseTo(220 - frame.x, 0);
  expect(note.pose.y).toBeCloseTo(120 - frame.y, 0);
  fireEvent.click(button('Undo'));
  await expect.poll(async () => boxOf(await saved(), 'Note')).toBeUndefined();
});
