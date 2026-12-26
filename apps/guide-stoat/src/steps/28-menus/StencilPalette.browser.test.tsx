import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import type { SceneCanvasApi } from '@weasel-js/core';
import { StencilPalette } from './StencilPalette';
import { STENCILS } from '../27-clipboard/stencils';

afterEach(cleanup);

// jsdom raises no click for a key, so the button's own repeated clicks are a browser's to show.
it('adds one box for a held Enter on a stencil button, not one for each repeat', async () => {
  const ingest = vi.fn(() => true);
  render(<StencilPalette canvas={{ ingest } as unknown as SceneCanvasApi} />);
  const button = screen.getByRole('button', { name: STENCILS[0].label });
  const repeats: boolean[] = [];
  button.addEventListener('keydown', (e) => repeats.push(e.repeat));
  button.focus();
  await userEvent.keyboard('{Enter>4/}');
  // The key was held: every keydown after the first is a repeat.
  expect(repeats).toEqual([false, true, true, true]);
  expect(ingest).toHaveBeenCalledTimes(1);
});
