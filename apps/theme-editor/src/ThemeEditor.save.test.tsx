import './labTestSetup';
import { act, cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ThemeEditor } from './ThemeEditor';
import { loadDraft, persistDraft, persistLastTheme } from './theme/draftStorage';
import { starterDefinition } from './theme/starter';
import { weasel } from './theme/fixtures';
import type { PutResult, StoredTheme } from '@weasel-js/theme/engine';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

vi.setConfig({ testTimeout: 20_000 });

vi.mock('./theme/draftStorage', async (actual) => {
  const real = await actual<typeof import('./theme/draftStorage')>();
  return { ...real, clearDraft: (name: string) => (refuse.clear ? Promise.resolve(false) : real.clearDraft(name)) };
});
// Whether the browser refuses to remove a draft, as a full quota does.
const refuse = vi.hoisted(() => ({ clear: false }));

function stubStorage() {
  const items = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    get length() {
      return items.size;
    },
    key: (i: number) => [...items.keys()][i] ?? null,
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => void items.set(k, v),
    removeItem: (k: string) => void items.delete(k),
  });
}

const edited = { ...weasel, description: 'edited' };

/** An editor on weasel's draft, begun at h1, whose save answers only when `land` is called. */
async function savingEditor() {
  stubStorage();
  persistLastTheme('weasel');
  await persistDraft({ definition: edited, baseHash: 'h1' });
  const stored: StoredTheme = { name: 'weasel', hash: 'h1', emits: true, definition: weasel };
  const other: StoredTheme = { name: 'harbor', hash: 'k1', emits: true, definition: starterDefinition('harbor') };
  let land = () => {};
  const put = vi.fn(
    () =>
      new Promise<PutResult>((done) => {
        land = () => done({ status: 'saved', hash: 'h2', issues: [], regenerated: false, problems: [] });
      }),
  );
  renderWithIcons(<ThemeEditor api={{ list: async () => [stored, other], get: vi.fn(), put }} />);
  await userEvent.click(await screen.findByRole('button', { name: 'Save, with unsaved changes' }));
  expect(put).toHaveBeenCalledWith('weasel', edited, 'h1');
  return { land: () => act(async () => land()), put };
}

const pick = async (from: string, to: string) => {
  await userEvent.click(screen.getByRole('button', { name: new RegExp(`^${from}`) }));
  await userEvent.click(await screen.findByRole('option', { name: to }));
};

describe('<ThemeEditor> a save that lands after the theme was switched', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    refuse.clear = false;
  });

  it('removes the draft it saved, so returning afterwards opens the file clean', async () => {
    const { land } = await savingEditor();
    await pick('weasel', 'harbor');
    await land();
    await waitFor(() => expect(loadDraft('weasel')).toBeNull());
    await pick('harbor', 'weasel');
    expect(await screen.findByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it('brings a workbench reopened before it landed onto the new file, clean', async () => {
    const { land } = await savingEditor();
    await pick('weasel', 'harbor');
    await pick('harbor', 'weasel');
    expect(await screen.findByRole('button', { name: 'Save, with unsaved changes' })).toBeInTheDocument();
    await land();
    expect(await screen.findByRole('button', { name: 'Save' })).toBeDisabled();
    await waitFor(() => expect(loadDraft('weasel')).toBeNull());
  });

  it('keeps edits made beyond the save, rebased on the new file', async () => {
    const { land } = await savingEditor();
    await pick('weasel', 'harbor');
    // The draft moved on while the save was out, as a second tab's edit does.
    await persistDraft({ definition: { ...edited, description: 'further' }, baseHash: 'h1' });
    await land();
    await waitFor(() => expect(loadDraft('weasel')).toEqual({ definition: { ...edited, description: 'further' }, baseHash: 'h2' }));
  });

  it('says so when the browser refuses to remove the draft, and does not reopen it', async () => {
    const { land } = await savingEditor();
    refuse.clear = true;
    await pick('weasel', 'harbor');
    await land();
    await pick('harbor', 'weasel');
    expect(await screen.findByText(/refused to remove the draft the save replaced/)).toBeInTheDocument();
    expect(loadDraft('weasel')?.baseHash).toBe('h1');
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });
});
