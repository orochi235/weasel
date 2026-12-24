import { cleanup, fireEvent, render, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Stoat } from './Stoat';

const disk = vi.hoisted(() => ({ file: null as Blob | null }));
vi.mock('@weasel-js/storage', () => ({
  downloadBlob: (blob: Blob) => { disk.file = blob; },
  pickFile: async () => disk.file && { name: 'stoat.json', text: () => disk.file!.text() },
}));

afterEach(() => {
  cleanup();
  disk.file = null;
});

it('starts an opened document with no last step', async () => {
  const view = render(<Stoat />);
  const press = (name: string) => fireEvent.click(view.getByRole('button', { name }));
  const readout = (name: string) => view.getByRole('status', { name }).textContent;
  press('Save');
  press('Add box');
  press('Undo');
  expect(readout('Last step')).toBe('Last step: undo: Add box');
  press('Open');
  await waitFor(() => expect(readout('File status')).toMatch(/^Opened stoat\.json/));
  expect(readout('Last step')).toBe('Last step: none');
});
