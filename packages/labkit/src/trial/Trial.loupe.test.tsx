import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { useRef } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { defineInstrument } from '../instrument/defineInstrument';
import { Lab } from '../lab/Lab';
import type { LensSource } from '../loupe/lens/lensSource';
import { useLensRegion } from '../loupe/regions/lensRegionContext';

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as never;
  // jsdom has no elementsFromPoint to spy on until one is defined.
  if (!document.elementsFromPoint) document.elementsFromPoint = () => [];
});
afterEach(() => vi.restoreAllMocks());

const plain = defineInstrument<Record<string, never>, Record<string, never>>({
  name: 'Plain',
  initialState: () => ({}),
  render: () => <p>the content</p>,
});

const red: LensSource<unknown> = {
  kind: 'live',
  produces: 'dom',
  label: () => 'Red',
  status: () => true,
  subscribe: () => () => {},
  sample: () => '#ff0000',
  attach: () => ({ update: () => {}, detach: () => {} }),
};
const RED_SOURCES = { live: red };

function RedRegion() {
  const ref = useRef<HTMLDivElement | null>(null);
  useLensRegion(ref, RED_SOURCES);
  return <div ref={ref} className="lk-test-red" />;
}

const painted = defineInstrument<Record<string, never>, Record<string, never>>({
  name: 'Painted',
  initialState: () => ({}),
  render: () => <RedRegion />,
});

const loupeButton = () => screen.findByRole('button', { name: 'Loupe' });
const lensCount = () => document.querySelectorAll('.lk-lens-interior').length;

describe('the trial toolbar’s Loupe toggle', () => {
  it('shows in every trial while the lab’s loupe is mounted, off at first', async () => {
    await renderSettled(<Lab instruments={[plain]} />, { wrapper: withIcons });
    expect(await loupeButton()).toHaveAttribute('aria-pressed', 'false');
    expect(lensCount()).toBe(0);
  });

  it('is absent from a lab that mounts no loupe', async () => {
    await renderSettled(<Lab instruments={[plain]} loupe={false} />, { wrapper: withIcons });
    expect(screen.queryByRole('button', { name: 'Loupe' })).toBeNull();
  });

  it('drops out of a trial that suppresses it', async () => {
    await renderSettled(<Lab instruments={[plain]} suppress={['loupe']} />, {
      wrapper: withIcons,
    });
    await waitFor(() => expect(document.querySelector('.lk-lab-loupe')).not.toBeNull());
    expect(screen.queryByRole('button', { name: 'Loupe' })).toBeNull();
  });

  it('latches one Glass lens on, and closes it when turned off', async () => {
    const user = userEvent.setup();
    await renderSettled(<Lab instruments={[plain]} />, { wrapper: withIcons });
    const toggle = await loupeButton();
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => expect(lensCount()).toBe(1));
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await waitFor(() => expect(lensCount()).toBe(0));
  });

  it('turns off when the latched lens is undone away', async () => {
    const user = userEvent.setup();
    await renderSettled(<Lab instruments={[plain]} />, { wrapper: withIcons });
    const toggle = await loupeButton();
    await user.click(toggle);
    await waitFor(() => expect(lensCount()).toBe(1));
    // Shift+L closes the current lens inside the Loupe keymap.
    await user.keyboard('{Alt>}l{/Alt}{Shift>}L{/Shift}');
    await waitFor(() => expect(toggle).toHaveAttribute('aria-pressed', 'false'));
    expect(lensCount()).toBe(0);
  });
});

describe('the trial’s eyedropper', () => {
  it('picks the color the region under the click shows', async () => {
    const user = userEvent.setup();
    await renderSettled(<Lab instruments={[painted]} />, { wrapper: withIcons });
    await user.click(await screen.findByRole('button', { name: 'Eyedropper' }));
    const region = document.querySelector('.lk-test-red') as HTMLElement;
    vi.spyOn(document, 'elementsFromPoint').mockReturnValue([region, document.body]);
    await act(async () => {
      fireEvent.click(region, { clientX: 20, clientY: 20 });
    });
    expect(screen.getByRole('button', { name: '#ff0000' })).toBeInTheDocument();
  });

  it('picks nothing over plain DOM, where the copy it shows has no color to give', async () => {
    const user = userEvent.setup();
    await renderSettled(<Lab instruments={[plain]} />, { wrapper: withIcons });
    await user.click(await screen.findByRole('button', { name: 'Eyedropper' }));
    const text = screen.getByText('the content');
    vi.spyOn(document, 'elementsFromPoint').mockReturnValue([text, document.body]);
    await act(async () => {
      fireEvent.click(text, { clientX: 20, clientY: 20 });
    });
    expect(screen.getByRole('button', { name: 'No color picked' })).toBeInTheDocument();
  });
});
