import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type ComposeConfig, composeConfig } from './composeConfig';
import { PresetsPanel } from './PresetsPanel';
import { composeSnippet } from './snippet';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('the presets panel', () => {
  it('shows the JSX for the badge on the stage, not for the one it copied', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: () => Promise.resolve() } });
    const before = composeConfig.defaults();
    const after: ComposeConfig = { ...before, look: { ...before.look, label: 'SOMETHING ELSE' } };
    const { rerender } = render(<PresetsPanel config={before} setConfig={() => {}} />, { wrapper: withIcons });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy JSX' }));
    });
    expect(screen.getByRole('status')).toHaveTextContent('Copied to the clipboard.');
    rerender(<PresetsPanel config={after} setConfig={() => {}} />);
    expect(screen.getByRole('textbox', { name: 'Badge JSX' })).toHaveValue(composeSnippet(after));
    expect(screen.queryByRole('status')).toBeNull();
  });

  it("keeps a newer copy's confirmation when an older clipboard write settles after it", async () => {
    const writes: (() => void)[] = [];
    vi.stubGlobal('navigator', { clipboard: { writeText: () => new Promise<void>((resolve) => writes.push(resolve)) } });
    const before = composeConfig.defaults();
    const after: ComposeConfig = { ...before, look: { ...before.look, label: 'NEWER' } };
    const { rerender } = render(<PresetsPanel config={before} setConfig={() => {}} />, { wrapper: withIcons });
    fireEvent.click(screen.getByRole('button', { name: 'Copy JSX' }));
    rerender(<PresetsPanel config={after} setConfig={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy JSX' }));
    await act(async () => writes[1]!());
    expect(screen.getByRole('status')).toHaveTextContent('Copied to the clipboard.');
    await act(async () => writes[0]!());
    expect(screen.getByRole('status')).toHaveTextContent('Copied to the clipboard.');
  });

  it('says so when the clipboard refuses the write', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: () => Promise.reject(new Error('denied')) } });
    render(<PresetsPanel config={composeConfig.defaults()} setConfig={() => {}} />, { wrapper: withIcons });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy JSX' }));
    });
    expect(screen.getByRole('status')).toHaveTextContent('Could not copy to the clipboard.');
  });
});
