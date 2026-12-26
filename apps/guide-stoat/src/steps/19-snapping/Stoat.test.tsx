import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type * as Guides from '@weasel-js/guides';
import { Stoat as Stoat19 } from './Stoat';
import { Stoat as Stoat20 } from '../20-schemas/Stoat';
import { Stoat as Stoat21 } from '../21-surfaces/Stoat';
import { Stoat as Stoat22 } from '../22-editing/Stoat';

const disk = vi.hoisted(() => ({ file: null as Blob | null, text: null as string | null }));
vi.mock('@weasel-js/storage', async (original) => ({
  ...await original<typeof import('@weasel-js/storage')>(),
  downloadBlob: (blob: Blob) => { disk.file = blob; },
  pickFile: async () => (disk.text !== null
    ? { name: 'broken.json', text: async () => disk.text! }
    : disk.file && { name: 'stoat.json', text: () => disk.file!.text() }),
}));
/** The guide store the editor's rulers hold, as the last render left it. */
const held = vi.hoisted(() => ({ guides: null as ReturnType<typeof Guides.useGuides> | null, guideLayers: 0 }));
vi.mock('@weasel-js/guides', async (original) => {
  const actual = await original<typeof Guides>();
  return {
    ...actual,
    useGuides: (...args: Parameters<typeof actual.useGuides>) => {
      const store = actual.useGuides(...args);
      held.guides = store;
      return store;
    },
    // Counts the canvases the guides layer is mounted on: a stack subscribes to a layer for as long as it shows it.
    createGuidesLayer: (opts: Parameters<typeof actual.createGuidesLayer>[0]) => actual.createGuidesLayer({
      ...opts,
      subscribe: (listener: () => void) => {
        held.guideLayers++;
        const off = opts.subscribe?.(listener);
        return () => { held.guideLayers--; off?.(); };
      },
    }),
  };
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  disk.file = null;
  disk.text = null;
  held.guides = null;
  held.guideLayers = 0;
});

describe.each([['19', Stoat19], ['20', Stoat20], ['21', Stoat21], ['22', Stoat22]])('step %s', (_step, Stoat) => {
  function open() {
    const view = render(<Stoat />);
    const press = (name: string) => fireEvent.click(view.getByRole('button', { name }));
    const readout = (name: string) => view.getByRole('status', { name }).textContent;
    return { view, press, readout };
  }

  it('starts an opened document with no last step', async () => {
    const { press, readout } = open();
    press('Save');
    press('Add box');
    press('Undo');
    expect(readout('Last step')).toBe('Last step: undo: Add box');
    press('Open');
    await waitFor(() => expect(readout('File status')).toMatch(/^Opened stoat\.json/));
    expect(readout('Last step')).toBe('Last step: none');
  });

  it("drops the last document's guides when another opens, with no history entry for it", async () => {
    const { view, press, readout } = open();
    press('Save');
    act(() => held.guides!.addGuide({ id: 'g1', axis: 'x', offset: 100 }));
    expect(held.guides!.getGuides()).toHaveLength(1);
    press('Open');
    await waitFor(() => expect(readout('File status')).toMatch(/^Opened stoat\.json/));
    expect(held.guides!.getGuides()).toEqual([]);
    // Clearing is no history step: the history is the opened file's, empty here.
    expect(readout('Last step')).toBe('Last step: none');
    expect(view.getAllByRole('option', { name: /Earliest retained state/ })).toHaveLength(1);
  });

  it('keeps the guides when an Open fails', async () => {
    const { press, readout } = open();
    act(() => held.guides!.addGuide({ id: 'g1', axis: 'x', offset: 100 }));
    disk.text = 'not a document';
    press('Open');
    await waitFor(() => expect(readout('File status')).toMatch(/^Could not open broken\.json/));
    expect(held.guides!.getGuides()).toHaveLength(1);
  });

  it('draws the guides on the overview as well as the main canvas', async () => {
    open();
    await waitFor(() => expect(held.guideLayers).toBe(2));
  });
});
