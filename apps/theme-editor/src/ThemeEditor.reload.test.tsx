import './labTestSetup';
import { cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ThemeEditor } from './ThemeEditor';
import type { ThemeApi } from './theme/api';
import { loadDraft, persistDraft, persistLastTheme } from './theme/draftStorage';
import { starterDefinition } from './theme/starter';
import { weasel } from './theme/fixtures';
import type { PutResult, StoredTheme } from '@weasel-js/theme/engine';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

vi.setConfig({ testTimeout: 20_000 });
// A <Lab> mounts in close to the default 1 s on an idle node; under a full suite's load it can take longer.
const mounted = { timeout: 5_000 };

// Storage that takes a while to take a write, as a slow or contended one does.
vi.mock('./theme/draftStorage', async (actual) => {
  const real = await actual<typeof import('./theme/draftStorage')>();
  return {
    ...real,
    clearDraft: (name: string) => {
      const clear = new Promise<boolean>((done) =>
        setTimeout(() => (refuse.clear ? done(false) : void real.clearDraft(name).then(done)), 50),
      );
      clears.add(clear);
      void clear.finally(() => clears.delete(clear));
      return clear;
    },
  };
});
// Whether the browser refuses to remove a draft, as a full quota does.
const refuse = vi.hoisted(() => ({ clear: false }));
// Clears still on their way. One a test leaves behind would land in the next test's storage and remove its draft.
const clears = vi.hoisted(() => new Set<Promise<boolean>>());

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

describe('<ThemeEditor> reload', () => {
  afterEach(async () => {
    cleanup();
    await Promise.all(clears);
    vi.unstubAllGlobals();
    refuse.clear = false;
  });

  it('opens the file, not the discarded draft, when the clear lands late', async () => {
    stubStorage();
    await persistDraft({ definition: { ...weasel, description: 'edited' }, baseHash: 'h1' });
    const stored: StoredTheme = { name: 'weasel', hash: 'h1', emits: true, definition: weasel };
    const api: ThemeApi = {
      list: async () => [stored],
      get: async () => ({ ...stored, hash: 'h9' }),
      put: vi.fn(async () => ({ status: 'conflict', hash: 'h9' }) as PutResult),
    };
    renderWithIcons(<ThemeEditor api={api} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Save, with unsaved changes' }, mounted));
    await userEvent.click(await screen.findByRole('button', { name: 'Reload from disk' }));
    expect(await screen.findByRole('button', { name: 'Save' })).toBeDisabled();
    await new Promise((r) => setTimeout(r, 100));
    expect(loadDraft('weasel')).toBeNull();
  });

  it('stays on the draft, saying why, when the browser refuses to remove it', async () => {
    stubStorage();
    refuse.clear = true;
    await persistDraft({ definition: { ...weasel, description: 'edited' }, baseHash: 'h1' });
    const stored: StoredTheme = { name: 'weasel', hash: 'h1', emits: true, definition: weasel };
    const api: ThemeApi = {
      list: async () => [stored],
      get: async () => ({ ...stored, hash: 'h9' }),
      put: vi.fn(async () => ({ status: 'conflict', hash: 'h9' }) as PutResult),
    };
    renderWithIcons(<ThemeEditor api={api} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Save, with unsaved changes' }, mounted));
    await userEvent.click(await screen.findByRole('button', { name: 'Reload from disk' }));
    expect(await screen.findByText(/Couldn't reload weasel from disk: the browser refused to remove the stored draft/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save, with unsaved changes' })).toBeInTheDocument();
  });

  it('keeps an unsaved theme, saying why, when the browser refuses to remove its draft', async () => {
    stubStorage();
    refuse.clear = true;
    await persistDraft({ definition: { ...starterDefinition('harbor'), pins: { fg: '{nope}' } }, baseHash: null });
    persistLastTheme('harbor');
    const stored: StoredTheme = { name: 'weasel', hash: 'h1', emits: true, definition: weasel };
    renderWithIcons(<ThemeEditor api={{ list: async () => [stored], get: vi.fn(), put: vi.fn() }} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Discard this unsaved theme' }, mounted));
    expect(await screen.findByText(/Couldn't discard harbor: the browser refused to remove the stored draft/)).toBeInTheDocument();
    expect(loadDraft('harbor')).not.toBeNull();
  });

  it('offers to discard a theme whose file was deleted after its draft was saved against it', async () => {
    stubStorage();
    await persistDraft({ definition: { ...starterDefinition('harbor'), pins: { fg: '{nope}' } }, baseHash: 'h1' });
    persistLastTheme('harbor');
    const stored: StoredTheme = { name: 'weasel', hash: 'h1', emits: true, definition: weasel };
    renderWithIcons(<ThemeEditor api={{ list: async () => [stored], get: vi.fn(), put: vi.fn() }} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Discard this unsaved theme' }, mounted));
    await new Promise((r) => setTimeout(r, 100));
    expect(loadDraft('harbor')).toBeNull();
  });

  it('leaves the theme open now alone when a reload of another one finishes after the switch', async () => {
    stubStorage();
    await persistDraft({ definition: { ...weasel, description: 'edited' }, baseHash: 'h1' });
    const stored: StoredTheme = { name: 'weasel', hash: 'h1', emits: true, definition: weasel };
    const other: StoredTheme = { name: 'harbor', hash: 'h2', emits: true, definition: starterDefinition('harbor') };
    let read = (_: StoredTheme) => {};
    const api: ThemeApi = {
      list: async () => [stored, other],
      get: () => new Promise<StoredTheme>((done) => (read = done)),
      put: vi.fn(async () => ({ status: 'conflict', hash: 'h9' }) as PutResult),
    };
    renderWithIcons(<ThemeEditor api={api} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Save, with unsaved changes' }, mounted));
    await userEvent.click(await screen.findByRole('button', { name: 'Reload from disk' }));
    await userEvent.click(screen.getByRole('button', { name: /^weasel/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'harbor' }));
    await userEvent.click(await screen.findByRole('button', { name: /^Scales,/ }));
    read({ ...stored, hash: 'h9' });
    await new Promise((r) => setTimeout(r, 100));
    expect(screen.getByRole('region', { name: 'Scales layer' })).toBeInTheDocument();
  });
});
