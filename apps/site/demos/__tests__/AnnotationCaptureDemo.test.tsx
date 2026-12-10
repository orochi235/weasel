import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { AnnotationCaptureDemo } from '../AnnotationCaptureDemo';
import { stubResizeObserver } from './pathEditLabHarness';
import { withIcons } from '../../testIcons';

let minted = 0;
const revoked: string[] = [];
vi.stubGlobal('URL', Object.assign(URL, {
  createObjectURL: () => `blob:capture-${++minted}`,
  revokeObjectURL: (url: string) => { revoked.push(url); },
}));

beforeAll(() => {
  window.history.replaceState(null, '', '/?test=1');
  stubResizeObserver();
});
afterEach(cleanup);

describe('AnnotationCaptureDemo', () => {
  it('revokes its last capture when it unmounts, and the next mount starts with none', async () => {
    const first = await renderSettled(<AnnotationCaptureDemo />, { wrapper: withIcons });
    fireEvent.click(await screen.findByRole('button', { name: 'Capture SVG' }));
    const shot = await screen.findByTestId('capture-result');
    const url = shot.getAttribute('src')!;
    first.unmount();
    expect(revoked).toContain(url);
    await renderSettled(<AnnotationCaptureDemo />, { wrapper: withIcons });
    expect(screen.queryByTestId('capture-result')).toBeNull();
  });

  it('drops a capture that resolves after the demo unmounts', async () => {
    const first = await renderSettled(<AnnotationCaptureDemo />, { wrapper: withIcons });
    const before = minted;
    fireEvent.click(await screen.findByRole('button', { name: 'Capture SVG' }));
    first.unmount();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(minted).toBe(before);
    await renderSettled(<AnnotationCaptureDemo />, { wrapper: withIcons });
    expect(screen.queryByTestId('capture-result')).toBeNull();
  });

  it('keeps the last good capture when a later one fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await renderSettled(<AnnotationCaptureDemo />, { wrapper: withIcons });
    fireEvent.click(await screen.findByRole('button', { name: 'Capture SVG' }));
    const url = (await screen.findByTestId('capture-result')).getAttribute('src');
    // A base with no markup is one capture rejects.
    screen.getByTestId('capture-base').remove();
    fireEvent.click(screen.getByRole('button', { name: 'Capture SVG' }));
    await waitFor(() => expect(console.error).toHaveBeenCalled());
    expect(screen.getByTestId('capture-result').getAttribute('src')).toBe(url);
  });

  it('keeps each mounted demo\'s pane and capture its own', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    error.mockClear();
    const first = await renderSettled(<AnnotationCaptureDemo />, { wrapper: withIcons });
    const second = await renderSettled(<AnnotationCaptureDemo />, { wrapper: withIcons });
    const a = within(first.container);
    fireEvent.click(a.getByRole('button', { name: 'Capture SVG' }));
    await a.findByTestId('capture-result');
    expect(within(second.container).queryByTestId('capture-result')).toBeNull();
    // The first demo's pane survives the second one unmounting: a capture with no base markup would reject.
    second.unmount();
    const before = a.getByTestId('capture-result').getAttribute('src');
    fireEvent.click(a.getByRole('button', { name: 'Capture SVG' }));
    await waitFor(() => expect(a.getByTestId('capture-result').getAttribute('src')).not.toBe(before));
    expect(error).not.toHaveBeenCalled();
  });
});
