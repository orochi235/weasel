import { act, cleanup, fireEvent, render, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { encodeSceneDocument } from '@weasel-js/core';
import { createFirstScene } from './document';
import { addBox } from './edits';
import { Stoat } from './Stoat';

const held = vi.hoisted(() => ({
  file: null as unknown,
}));
vi.mock('@weasel-js/storage', async (original) => ({
  ...await original<typeof import('@weasel-js/storage')>(), pickFile: () => Promise.resolve(held.file),
}));
// 50,000 boxes are the browser test's: here the large document is an empty one, put in the scene's place the same way.
vi.mock('./large', async (original) => ({
  ...await original<typeof import('./large')>(),
  loadLargeDocument: (scene: ReturnType<typeof createFirstScene>) => scene.loadState(createFirstScene().toJSON()),
}));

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
  expect(entries()).toEqual(['Start of history']);
});
