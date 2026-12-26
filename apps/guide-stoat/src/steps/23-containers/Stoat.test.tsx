import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type * as Guides from '@weasel-js/guides';
import { Stoat as Stoat23 } from './Stoat';
import { Stoat as Stoat25 } from '../25-followers/Stoat';
import { Stoat as Stoat26 } from '../26-text/Stoat';
import { Stoat as Stoat27 } from '../27-clipboard/Stoat';
import { Stoat as Stoat28 } from '../28-menus/Stoat';
import { Stoat as Stoat30 } from '../30-kit/Stoat';
import { Stoat as Stoat31 } from '../31-themes/Stoat';

const disk = vi.hoisted(() => ({ file: null as Blob | null, text: null as string | null }));
vi.mock('@weasel-js/storage', async (original) => ({
  ...await original<typeof import('@weasel-js/storage')>(),
  downloadBlob: (blob: Blob) => { disk.file = blob; },
  pickFile: async () => (disk.text !== null
    ? { name: 'broken.json', text: async () => disk.text! }
    : disk.file && { name: 'stoat.json', text: () => disk.file!.text() }),
}));
/** The guide store the editor's rulers hold, as the last render left it. */
const held = vi.hoisted(() => ({ guides: null as ReturnType<typeof Guides.useGuides> | null }));
vi.mock('@weasel-js/guides', async (original) => {
  const actual = await original<typeof Guides>();
  return {
    ...actual,
    useGuides: (...args: Parameters<typeof actual.useGuides>) => {
      const store = actual.useGuides(...args);
      held.guides = store;
      return store;
    },
  };
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  disk.file = null;
  disk.text = null;
  held.guides = null;
});

describe.each([
  ['23', Stoat23], ['25', Stoat25], ['26', Stoat26], ['27', Stoat27], ['28', Stoat28], ['30', Stoat30],
  ['31', Stoat31],
])('step %s', (_step, Stoat) => {
  function open() {
    const view = render(<Stoat />);
    const press = (name: string) => fireEvent.click(view.getByRole('button', { name }));
    const readout = () => view.getByRole('status', { name: 'File status' }).textContent;
    return { press, readout };
  }

  it("drops the last document's guides when another opens", async () => {
    const { press, readout } = open();
    press('Save');
    act(() => held.guides!.addGuide({ id: 'g1', axis: 'x', offset: 100 }));
    expect(held.guides!.getGuides()).toHaveLength(1);
    press('Open');
    await waitFor(() => expect(readout()).toMatch(/^Opened stoat\.json/));
    expect(held.guides!.getGuides()).toEqual([]);
  });

  it('keeps the guides when an Open fails', async () => {
    const { press, readout } = open();
    act(() => held.guides!.addGuide({ id: 'g1', axis: 'x', offset: 100 }));
    disk.text = 'not a document';
    press('Open');
    await waitFor(() => expect(readout()).toMatch(/^Could not open broken\.json/));
    expect(held.guides!.getGuides()).toHaveLength(1);
  });
});
