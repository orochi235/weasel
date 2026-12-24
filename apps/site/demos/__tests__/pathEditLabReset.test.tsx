import { cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { giveKeys } from '@weasel-js/react/testing/giveKeys';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { StrictMode } from 'react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { LAB_PATH_ID } from '../pathEditLabScene';
import { ResampleLabDemo } from '../ResampleLabDemo';
import { press, sceneCanvas, stubResizeObserver } from './pathEditLabHarness';
import { withIcons } from '../../testIcons';

beforeAll(() => {
  window.history.replaceState(null, '', '/?test=1');
  stubResizeObserver();
});
afterEach(() => {
  cleanup();
  delete window.__weaselTest;
});

describe('a path-edit lab on Reset', () => {
  it('selects the path again after the selection was cleared', async () => {
    const { container } = await renderSettled(<StrictMode><ResampleLabDemo /></StrictMode>, { wrapper: withIcons });
    expect(window.__weaselTest!.getSelection()).toEqual([LAB_PATH_ID]);
    // One Escape leaves path edit and the next clears the selection.
    giveKeys(sceneCanvas(container));
    press('Escape', 'Escape');
    press('Escape', 'Escape');
    expect(window.__weaselTest!.getSelection()).toEqual([]);

    await userEvent.click(screen.getByRole('button', { name: 'Reset trial' }));
    expect(window.__weaselTest!.getSelection()).toEqual([LAB_PATH_ID]);
  });
});
