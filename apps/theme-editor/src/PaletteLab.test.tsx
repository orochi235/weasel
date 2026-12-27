import './labTestSetup';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PaletteLab } from './PaletteLab';
import { loadLive } from './presets';
import { formatShortcut } from '@weasel-js/gestures';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

/**
 * The lab's undo/redo/reset rail. It is labkit chrome, so the assertions are
 * on the roles and names the kit's toolbar region produces rather than on
 * class names — the CSS-module proxy answers to a key whether or not a rule
 * still defines it.
 */
describe('<PaletteLab> action rail', () => {
  // The lab keeps its state and history in storage: each test starts with none.
  beforeEach(() => {
    const items = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      get length() { return items.size; },
      key: (i: number) => [...items.keys()][i] ?? null,
      getItem: (k: string) => items.get(k) ?? null,
      setItem: (k: string, v: string) => void items.set(k, v),
      removeItem: (k: string) => void items.delete(k),
    });
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  function rail(): HTMLElement {
    return screen.getByRole('toolbar', { name: 'Lab actions' });
  }

  it('renders the three controls in the lab toolbar', () => {
    renderWithIcons(<PaletteLab />);
    expect(within(rail()).getAllByRole('button')).toHaveLength(3);
    for (const name of ['Undo', 'Redo', 'Reset']) expect(within(rail()).getByRole('button', { name })).toBeTruthy();
  });

  it('takes a fractional count typed as the whole one a reload reads', async () => {
    const { unmount } = renderWithIcons(<PaletteLab />);
    const colors = () => screen.getByRole('spinbutton', { name: 'Colors' });
    fireEvent.focus(colors());
    fireEvent.change(colors(), { target: { value: '7.5' } });
    fireEvent.blur(colors());
    expect(colors()).toHaveValue('8');
    await waitFor(() => expect(loadLive()?.c.count).toBe(8));
    unmount();
    renderWithIcons(<PaletteLab />);
    expect(colors()).toHaveValue('8');
  });

  it('titles undo and redo with their shortcuts', async () => {
    const user = userEvent.setup();
    renderWithIcons(<PaletteLab />);
    // A disabled button takes no focus and shows no tooltip, so give each one history first.
    await user.click(screen.getByRole('radio', { name: 'Light' }));
    expect(await tooltipOf('Undo')).toContain(`Undo (${formatShortcut({ key: 'z', mod: true })})`);
    await user.click(within(rail()).getByRole('button', { name: 'Undo' }));
    expect(await tooltipOf('Redo')).toContain(`Redo (${formatShortcut({ key: 'z', mod: true, shift: true })})`);
  });

  /** RAC opens a tooltip only on keyboard focus, so enter keyboard modality first. */
  async function tooltipOf(name: string): Promise<string | null> {
    fireEvent.keyDown(document.body, { key: 'Tab' });
    act(() => within(rail()).getByRole('button', { name }).focus());
    return (await screen.findByRole('tooltip')).textContent;
  }

  it('disables undo and redo until there is history to move through', async () => {
    const user = userEvent.setup();
    renderWithIcons(<PaletteLab />);
    expect(within(rail()).getByRole('button', { name: 'Undo' })).toBeDisabled();
    expect(within(rail()).getByRole('button', { name: 'Redo' })).toBeDisabled();

    // Any edit is enough; the surface toggle is the cheapest one to reach.
    await user.click(screen.getByRole('radio', { name: 'Light' }));
    expect(within(rail()).getByRole('button', { name: 'Undo' })).toBeEnabled();
    expect(within(rail()).getByRole('button', { name: 'Redo' })).toBeDisabled();

    await user.click(within(rail()).getByRole('button', { name: 'Undo' }));
    expect(within(rail()).getByRole('button', { name: 'Undo' })).toBeDisabled();
    expect(within(rail()).getByRole('button', { name: 'Redo' })).toBeEnabled();
  });

  it('resets to the default state', async () => {
    const user = userEvent.setup();
    renderWithIcons(<PaletteLab />);
    await user.click(screen.getByRole('radio', { name: 'Light' }));
    expect(screen.getByRole('radio', { name: 'Light' })).toHaveAttribute('aria-checked', 'true');

    await user.click(within(rail()).getByRole('button', { name: 'Reset' }));
    expect(screen.getByRole('radio', { name: 'Dark' })).toHaveAttribute('aria-checked', 'true');
  });
});

describe('<PaletteLab> with storage refused', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('says the palette is not being kept', async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => { throw new DOMException('full', 'QuotaExceededError'); },
      removeItem: () => {},
    });
    renderWithIcons(<PaletteLab />);
    expect(await screen.findByText(/This palette is not being kept in the browser/)).toBeInTheDocument();
  });
});
