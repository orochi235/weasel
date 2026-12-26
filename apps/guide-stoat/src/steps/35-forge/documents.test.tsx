import { act, cleanup, fireEvent, render, renderHook, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { HOME_VIEW, createScene, encodeSceneDocument, pagesOf, type RectPose } from '@weasel-js/core';
import { usePages } from '@weasel-js/editor';
import { PAGE_RUN, PAGE_SIZE, createFirstScene } from './document';
import { Stoat } from './Stoat';

const held = vi.hoisted(() => ({
  text: '',
  guides: null as null | ReturnType<typeof import('@weasel-js/guides').useGuides>,
}));
vi.mock('@weasel-js/storage', async (original) => ({
  ...await original<typeof import('@weasel-js/storage')>(),
  pickFile: async () => ({ name: 'next.json', text: async () => held.text }),
}));
// The store Stoat's rulers write to, which its guides layer and snap source read.
vi.mock('@weasel-js/guides', async (original) => {
  const real = await original<typeof import('@weasel-js/guides')>();
  return { ...real, useGuides: () => (held.guides = real.useGuides()) };
});

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  localStorage.clear();
});

/** Stoat with one guide, and a way to run a row of its File menu. */
function mount() {
  const view = render(<Stoat />);
  act(() => held.guides!.addGuide({ id: 'g', axis: 'x', offset: 100 }));
  const choose = async (row: RegExp) => {
    fireEvent.pointerDown(within(view.getByRole('menubar', { name: 'Menu bar' })).getByRole('menuitem', { name: 'File' }));
    fireEvent.click(within(await view.findByRole('menu')).getByRole('menuitem', { name: row }));
  };
  return { status: () => view.getByLabelText('File status').textContent, choose };
}

it.each([
  ['New', /^New/, 'New document'],
  ['Open', /^Open/, 'Opened next.json, history restored'],
])('starts the document %s puts in place with no guides', async (_, row, report) => {
  const { status, choose } = mount();
  held.text = JSON.stringify(encodeSceneDocument(createFirstScene()));
  await choose(row);
  await waitFor(() => expect(status()).toBe(report));
  expect(held.guides!.getGuides()).toEqual([]);
});

it('keeps the guides when an Open fails', async () => {
  const { status, choose } = mount();
  held.text = 'not a document';
  await choose(/^Open/);
  await waitFor(() => expect(status()).toMatch(/^Could not open next\.json/));
  expect(held.guides!.getGuides()).toHaveLength(1);
});

it("adds a page of Stoat's size to a document with none, not the frame's portrait paper", () => {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const { result } = renderHook(() => usePages(scene, HOME_VIEW, { width: 560, height: 320 }, () => {}, PAGE_RUN));
  act(() => result.current.add());
  expect(pagesOf(scene)?.pages).toEqual([expect.objectContaining(PAGE_SIZE)]);
});
