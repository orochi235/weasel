import { act, cleanup, fireEvent, render, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { encodeSceneDocument } from '@weasel-js/core';
import { createFirstScene } from './document';
import { addBox } from '../36-large/edits';
import { Stoat } from './Stoat';

const held = vi.hoisted(() => ({
  file: null as unknown,
  guides: null as null | ReturnType<typeof import('@weasel-js/guides').useGuides>,
}));
vi.mock('@weasel-js/storage', async (original) => ({
  ...await original<typeof import('@weasel-js/storage')>(), pickFile: () => Promise.resolve(held.file),
}));
// 50,000 boxes are the browser test's: here the large document is an empty one, put in the scene's place the same way.
vi.mock('../36-large/large', async (original) => ({
  ...await original<typeof import('../36-large/large')>(),
  loadLargeDocument: (scene: ReturnType<typeof createFirstScene>) => scene.loadState(createFirstScene().toJSON()),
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

/** A file whose text arrives when `read` is called: Stoat's first document with a box added, or text that is none. */
function pickedFile(name: string, broken = false) {
  const saved = createFirstScene();
  addBox(saved);
  let read = () => {};
  const text = new Promise<string>((resolve) => {
    read = () => resolve(broken ? 'not a document' : JSON.stringify(encodeSceneDocument(saved)));
  });
  held.file = { name, text: () => text };
  return { read };
}

function mount() {
  const view = render(<Stoat />);
  const status = () => view.getByLabelText('File status').textContent;
  const entries = () => within(view.getByRole('listbox', { name: 'History' })).getAllByRole('option').map((o) => o.textContent);
  const choose = async (row: RegExp) => {
    const bar = within(view.getByRole('menubar', { name: 'Menu bar' }));
    fireEvent.pointerDown(bar.getByRole('menuitem', { name: 'File' }));
    fireEvent.click(within(await view.findByRole('menu')).getByRole('menuitem', { name: row }));
    await waitFor(() => expect(view.queryByRole('menu')).toBeNull());
  };
  return { status, entries, choose };
}

/** The commands that put another document in the scene's place at once, and what each reports. */
const REPLACED = [['New', /^New/, 'New document'], ['Open large document', /^Open large/, 'Opened 50,000 boxes']] as const;

it.each(REPLACED)('keeps the document %s made when a file chosen before it is read after', async (_, row, report) => {
  const { status, entries, choose } = mount();
  const slow = pickedFile('slow.json');
  await choose(/^Open(?! large)/);
  await choose(row);
  expect(status()).toBe(report);
  await act(async () => {
    slow.read();
    await new Promise((done) => setTimeout(done, 20));
  });
  expect(status()).toBe(report);
  expect(entries()).toEqual(['Earliest retained state']);
});

const GUIDE = { id: 'g', axis: 'x', offset: 100 } as const;

it.each([...REPLACED, ['Open', /^Open(?! large)/, 'Opened next.json, history restored']] as const)(
  'starts the document %s puts in place with no guides, and no entry for clearing them', async (name, row, report) => {
    const { status, entries, choose } = mount();
    act(() => held.guides!.addGuide(GUIDE));
    expect(held.guides!.getGuides()).toHaveLength(1);
    if (name === 'Open') pickedFile('next.json').read();
    await choose(row);
    await waitFor(() => expect(status()).toBe(report));
    expect(held.guides!.getGuides()).toEqual([]);
    expect(entries()).toEqual(name === 'Open' ? ['Earliest retained state', 'Add box'] : ['Earliest retained state']);
  },
);

it('keeps the guides when an Open fails', async () => {
  const { status, choose } = mount();
  act(() => held.guides!.addGuide(GUIDE));
  pickedFile('broken.json', true).read();
  await choose(/^Open(?! large)/);
  await waitFor(() => expect(status()).toMatch(/^Could not open broken\.json/));
  expect(held.guides!.getGuides()).toHaveLength(1);
});
