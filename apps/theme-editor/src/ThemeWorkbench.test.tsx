import './labTestSetup';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ThemeDefinition } from '@weasel-js/theme';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ThemeWorkbench, type WorkbenchProps } from './ThemeWorkbench';
import type { ThemeApi } from './theme/api';
import { download } from './theme/exportFiles';
import { weasel } from './theme/fixtures';
import { removePin, setPin } from './theme/model';
import type { PutResult, StoredTheme } from '@weasel-js/theme/engine';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

vi.mock('./theme/exportFiles', async (importOriginal) => ({ ...(await importOriginal<typeof import('./theme/exportFiles')>()), download: vi.fn() }));

const stored: StoredTheme = { name: 'weasel', hash: 'h1', emits: true, definition: weasel };
const apiWith = (put: ThemeApi['put'] = vi.fn()): ThemeApi => ({ list: async () => [stored], get: async () => stored, put });
const edited = { ...weasel, description: 'edited' };

function renderBench(overrides: Partial<WorkbenchProps> = {}): WorkbenchProps {
  const props: WorkbenchProps = {
    api: apiWith(),
    themes: [stored],
    stored,
    start: { definition: weasel, baseHash: 'h1' },
    onPick: vi.fn(),
    onSaved: vi.fn(),
    onReload: vi.fn(async () => {}),
    onDiscard: vi.fn(),
    onNew: vi.fn(() => null),
    ...overrides,
  };
  renderWithIcons(<ThemeWorkbench {...props} />);
  return props;
}

describe('<ThemeWorkbench>', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('does not store a draft that does not derive', () => {
    const items = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => items.get(k) ?? null,
      setItem: (k: string, v: string) => void items.set(k, v),
      removeItem: (k: string) => void items.delete(k),
    });
    renderBench({ start: { definition: { ...weasel, pins: { ...weasel.pins, fg: '{nope}' } }, baseHash: 'h1' } });
    expect(screen.getByText(/weasel does not derive/)).toBeInTheDocument();
    expect([...items.keys()]).toEqual([]);
  });

  it('says a draft is not being kept when the browser refuses to store it', async () => {
    vi.stubGlobal('localStorage', {
      length: 0,
      key: () => null,
      getItem: () => null,
      setItem: () => { throw new DOMException('full', 'QuotaExceededError'); },
      removeItem: () => {},
    });
    renderBench({ start: { definition: edited, baseHash: 'h1' } });
    expect(await screen.findByText(/This draft is not being kept in the browser/)).toBeInTheDocument();
  });

  describe('a draft that does not derive', () => {
    const broken = () => renderBench({ start: { definition: { ...weasel, pins: { ...weasel.pins, fg: '{nope}' } }, baseHash: 'h1' } });

    it('lists its pins for repair, the one the error names first', () => {
      broken();
      const rows = within(screen.getByRole('region', { name: 'Pins' })).getAllByRole('listitem');
      expect(rows[0]).toHaveTextContent('fg');
      expect(rows[0]).toHaveTextContent('named in the error');
      expect(within(rows[0]!).getByRole('textbox', { name: 'fg' })).toHaveValue('{nope}');
      expect(rows[1]).not.toHaveTextContent('named in the error');
    });

    it('can still export the draft as its definition', async () => {
      broken();
      await userEvent.click(screen.getByRole('button', { name: 'Export' }));
      const dialog = await screen.findByRole('dialog');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Definition' }));
      expect(download).toHaveBeenCalled();
      expect(within(dialog).queryByRole('status')).toBeNull();
    });

    it('opens the editor on the same draft once the pin at fault is removed', () => {
      broken();
      fireEvent.click(screen.getByRole('button', { name: 'Remove pin fg' }));
      expect(screen.queryByText(/does not derive/)).not.toBeInTheDocument();
      // One pin fewer than the 23 the theme ships: every other edit is still here.
      expect(screen.getByRole('button', { name: /^Ramps/ })).toBeInTheDocument();
    });

    it('opens the editor once the pin at fault is given a value that derives, with focus in it', async () => {
      broken();
      const fg = screen.getByRole('textbox', { name: 'fg' });
      // Half-way through retyping the reference, the text would derive as a plain string; the repair stays open.
      await userEvent.click(fg);
      await userEvent.keyboard('{Backspace}');
      expect(screen.getByRole('region', { name: 'Pins' })).toBeInTheDocument();
      fireEvent.change(fg, { target: { value: '#101010' } });
      await userEvent.keyboard('{Enter}');
      expect(screen.queryByText(/does not derive/)).not.toBeInTheDocument();
      expect(document.activeElement).toBe(screen.getByRole('region', { name: /layer$/ }));
    });
  });

  describe('a draft that stops deriving mid-edit', () => {
    const breakIt = () => {
      fireEvent.click(screen.getByRole('button', { name: /^Pins/ }));
      // A pin drawn as a row of its own: the status colors share one swatch family.
      fireEvent.change(screen.getByRole('textbox', { name: 'focus-ring value' }), { target: { value: '{nope}' } });
      expect(screen.getByText(/This draft does not derive/)).toBeInTheDocument();
    };

    it('still opens the Scales layer, on the last draft that derived', () => {
      renderBench();
      breakIt();
      fireEvent.click(screen.getByRole('button', { name: /^Scales/ }));
      expect(screen.getAllByRole('region', { name: / scale$/ }).length).toBeGreaterThan(0);
    });

    it('says a reload opens the last version that derived, not the edits since', () => {
      renderBench();
      breakIt();
      expect(screen.getByText(/the browser keeps that one until this derives again: a reload opens it, not these edits/)).toBeInTheDocument();
    });

    it('holds Save while the draft does not derive', () => {
      const put = vi.fn();
      renderBench({ api: apiWith(put) });
      breakIt();
      const save = screen.getByRole('button', { name: 'Save, with unsaved changes' });
      expect(save).toBeDisabled();
      fireEvent.click(save);
      expect(put).not.toHaveBeenCalled();
    });

    it('keeps rendering while a ramp is compared in the preview', () => {
      renderBench();
      fireEvent.click(screen.getByRole('button', { name: /^Ramps/ }));
      fireEvent.click(within(screen.getByRole('region', { name: 'gray ramp' })).getByRole('button', { name: 'Compare in preview' }));
      breakIt();
      expect(screen.getByRole('navigation', { name: 'Layers' })).toBeInTheDocument();
    });
  });

  describe('comparing a ramp', () => {
    it('ends by itself once adopting leaves no pin of the draft\'s own to compare', async () => {
      renderBench();
      const gray = () => within(screen.getByRole('region', { name: 'gray ramp' }));
      await userEvent.click(gray().getByRole('button', { name: 'Compare in preview' }));
      expect(screen.getByRole('region', { name: 'Pinned' })).toBeInTheDocument();
      await userEvent.click(gray().getByRole('button', { name: 'Adopt generated' }));
      await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Adopt' }));
      expect(screen.queryByRole('region', { name: 'Pinned' })).toBeNull();
      expect(screen.getByRole('region', { name: 'Draft' })).toBeInTheDocument();
      expect(gray().queryByRole('button', { name: 'Compare in preview', pressed: true })).toBeNull();
    });

    it('says when the generated ramp cannot be baked, and keeps the draft preview', async () => {
      // gray-900 exists only in dark; the draft's flat pin supplies it in light, where `a` reads it.
      const def = {
        name: 'x',
        axes: { mode: { default: 'dark', values: { dark: { scheme: 'dark' }, light: { scheme: 'light' } } } },
        ramps: { gray: { kind: 'lightness', steps: { by: 'mode', dark: ['50', '900'], light: ['50'] }, lightness: [0.97, 0.16] } },
        pins: { 'gray-900': { value: '#141820', type: 'color' }, a: { value: '{gray-900}', type: 'color' } },
      } as unknown as ThemeDefinition;
      const theme: StoredTheme = { name: 'x', hash: 'x1', emits: true, definition: def };
      renderBench({ themes: [theme], stored: theme, start: { definition: def, baseHash: 'x1' } });
      const gray = within(screen.getByRole('region', { name: 'gray ramp' }));
      await userEvent.click(gray.getByRole('button', { name: 'Compare in preview' }));
      expect(screen.getByText(/The generated gray ramp cannot be compared/)).toBeInTheDocument();
      expect(screen.getByRole('region', { name: 'Draft' })).toBeInTheDocument();
      expect(gray.getByRole('button', { name: 'Compare in preview' })).toHaveAttribute('aria-pressed', 'true');
    });
  });

  it('opens a theme whose mode axis lists no values, showing that issue', () => {
    const empty: ThemeDefinition = { name: 'empty', axes: { mode: { default: 'dark', values: {} } } };
    const emptyStored: StoredTheme = { name: 'empty', hash: 'e1', emits: true, definition: empty };
    renderBench({ themes: [emptyStored], stored: emptyStored, start: { definition: empty, baseHash: 'e1' } });
    expect(screen.getByText(/axis "mode" has no values/)).toBeInTheDocument();
  });

  it('reports how many own tokens a pin overrides, and each layer in the rail', () => {
    renderBench();
    expect(screen.getByText('23 of 199 overridden')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Ramps/ })).toHaveTextContent('23 pinned');
  });

  it('holds Save until the draft differs from what is on disk', () => {
    renderBench();
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it('reads clean once an edit brings the draft back to what is on disk', async () => {
    // `setPin` appends, so disk holds gray-800 last, at the value the Pin button writes.
    const onDisk = setPin(removePin(weasel, 'gray-800'), 'gray-800', { value: '#1a1c21', type: 'color' });
    const disk: StoredTheme = { ...stored, definition: onDisk };
    renderBench({ themes: [disk], stored: disk, start: { definition: removePin(onDisk, 'gray-800'), baseHash: 'h1' } });
    await userEvent.click(screen.getByRole('button', { name: 'Pin gray-800' }));
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it('announces a save and moves focus to the announcement', async () => {
    const put = vi.fn(async () => ({ status: 'saved', hash: 'h2', issues: [], regenerated: false, problems: [] }) as PutResult);
    renderBench({ api: apiWith(put), start: { definition: edited, baseHash: 'h1' } });
    await userEvent.click(screen.getByRole('button', { name: 'Save, with unsaved changes' }));
    const region = (await screen.findByText(/^Saved\./)).closest('[role="status"]');
    expect(region).not.toBeNull();
    expect(document.activeElement).toBe(region);
  });

  it('saves against the hash the draft began at, then reads clean', async () => {
    const put = vi.fn(async () => ({ status: 'saved', hash: 'h2', issues: [], regenerated: true, problems: [] }) as PutResult);
    const props = renderBench({ api: apiWith(put), start: { definition: edited, baseHash: 'h1' } });
    await userEvent.click(screen.getByRole('button', { name: 'Save, with unsaved changes' }));
    expect(put).toHaveBeenCalledWith('weasel', edited, 'h1');
    expect(await screen.findByText(/^Saved\./)).toBeInTheDocument();
    expect(props.onSaved).toHaveBeenCalledWith({ ...stored, hash: 'h2', definition: edited }, 'h1');
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it('offers the three export formats', async () => {
    renderBench();
    await userEvent.click(screen.getByRole('button', { name: 'Export' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getAllByRole('button').map((b) => b.textContent)).toEqual(expect.arrayContaining(['Emitted CSS', 'Definition', 'DTCG']));
  });

  it('says why an export fails, in the dialog', async () => {
    // Derives fine; only the CSS emitter rejects two axes carrying a color scheme.
    const twoSchemes: ThemeDefinition = {
      name: 'two-schemes',
      axes: {
        mode: { default: 'dark', values: { dark: { scheme: 'dark' }, light: { scheme: 'light' } } },
        paper: { default: 'plain', values: { plain: { scheme: 'light' } } },
      },
    };
    const theme: StoredTheme = { name: 'two-schemes', hash: 'h1', emits: true, definition: twoSchemes };
    renderBench({ themes: [theme], stored: theme, start: { definition: twoSchemes, baseHash: 'h1' } });
    await userEvent.click(screen.getByRole('button', { name: 'Export' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Emitted CSS' }));
    expect(within(dialog).getByRole('status')).toHaveTextContent('only one axis may carry a color scheme, but mode and paper do');
  });

  it('offers to reload when the file moved on since the draft began', async () => {
    const put = vi.fn(async () => ({ status: 'conflict', hash: 'h9' }) as PutResult);
    const props = renderBench({ api: apiWith(put), start: { definition: edited, baseHash: 'h0' } });
    await userEvent.click(screen.getByRole('button', { name: 'Save, with unsaved changes' }));
    const status = (await screen.findByText(/changed on disk/)).closest<HTMLElement>('[role="status"]')!;
    expect(status).not.toBeNull();
    await userEvent.click(within(status).getByRole('button', { name: 'Reload from disk' }));
    expect(props.onReload).toHaveBeenCalled();
  });

  it('opens New theme empty each time, without the last attempt or its error', async () => {
    renderBench({ onNew: vi.fn(() => 'Use lowercase letters.') });
    await userEvent.click(screen.getByRole('button', { name: 'New theme' }));
    let dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Name' }), 'Bad Name');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create' }));
    expect(within(dialog).getByText('Use lowercase letters.')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await userEvent.click(screen.getByRole('button', { name: 'New theme' }));
    dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('textbox', { name: 'Name' })).toHaveValue('');
    expect(within(dialog).queryByText('Use lowercase letters.')).toBeNull();
  });
});
