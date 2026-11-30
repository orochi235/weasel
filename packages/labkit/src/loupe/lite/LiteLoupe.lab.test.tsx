import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { giveKeys } from '@weasel-js/react/testing/giveKeys';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { defineInstrument } from '../../instrument/defineInstrument';
import { Lab } from '../../lab/Lab';
import { LOUPE_LITE } from './LabLiteLoupe';
import { LiteLoupe } from './LiteLoupe';
import { SECOND_LOUPE_WARNING } from './secondLoupe';

const realGetContext = HTMLCanvasElement.prototype.getContext;
beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as never;
  if (!document.elementsFromPoint) document.elementsFromPoint = () => [];
});
afterAll(() => {
  HTMLCanvasElement.prototype.getContext = realGetContext;
});
afterEach(() => vi.restoreAllMocks());

const bare = defineInstrument<Record<string, never>, Record<string, never>>({
  name: 'Bare',
  initialState: () => ({}),
  render: () => (
    <LiteLoupe>
      <p>the content</p>
    </LiteLoupe>
  ),
});

const alsoBare = defineInstrument<Record<string, never>, Record<string, never>>({
  ...bare,
  name: 'Also bare',
});

const plain = defineInstrument<Record<string, never>, Record<string, never>>({
  name: 'Plain',
  initialState: () => ({}),
  render: () => <p>the content</p>,
});

const secondLoupeWarnings = (warn: { mock: { calls: unknown[][] } }) =>
  warn.mock.calls.filter(([m]) => m === SECOND_LOUPE_WARNING);

describe('a bare <LiteLoupe> in a lab', () => {
  it('warns once that it is a second magnifier while the lab mounts its own', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await renderSettled(<Lab instruments={[bare, alsoBare]} opening={['Bare', 'Also bare']} />, {
      wrapper: withIcons,
    });
    // The lab's loupe is loaded lazily, and reports itself once it mounts.
    await waitFor(() => expect(document.querySelector('.lk-lab-loupe')).not.toBeNull());
    await waitFor(() => expect(secondLoupeWarnings(warn)).toHaveLength(1));
  });

  it('stays silent under `loupe={false}`, and peeks', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await renderSettled(<Lab instruments={[bare]} loupe={false} />, { wrapper: withIcons });
    expect(secondLoupeWarnings(warn)).toHaveLength(0);
    expect(screen.queryByRole('button', { name: 'Loupe' })).toBeNull();
    const host = document.querySelector('.lk-loupe-host') as HTMLElement;
    fireEvent.pointerMove(host, { clientX: 20, clientY: 20 });
    giveKeys(host);
    act(() => {
      fireEvent.keyDown(window, { key: 'Alt' });
    });
    expect(document.querySelector('.lk-loupe')).not.toBeNull();
    act(() => {
      fireEvent.keyUp(window, { key: 'Alt' });
    });
  });

  it('is not what `LOUPE_LITE` mounts, whose own lens never warns', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await renderSettled(<Lab instruments={[plain]} loupe={LOUPE_LITE} />, { wrapper: withIcons });
    await waitFor(() => expect(document.querySelector('.lk-lite-loupe')).not.toBeNull());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Loupe' })).toBeInTheDocument());
    expect(secondLoupeWarnings(warn)).toHaveLength(0);
  });
});
