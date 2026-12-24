import { cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { countPathAnchors, type Path } from '@weasel-js/core';
import { giveKeys } from '@weasel-js/react/testing/giveKeys';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { StrictMode } from 'react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { LAB_PATH_ID } from '../pathEditLabScene';
import { ResampleLabDemo } from '../ResampleLabDemo';
import { click, press, sceneCanvas, stubResizeObserver } from './pathEditLabHarness';
import { withIcons } from '../../testIcons';

beforeAll(() => {
  window.history.replaceState(null, '', '/?test=1');
  stubResizeObserver();
});
afterEach(() => {
  cleanup();
  delete window.__weaselTest;
});

const labPath = () => window.__weaselTest!.getScene().nodes.find((n) => n.id === LAB_PATH_ID);

describe('a path-edit lab on Reset', () => {
  it('selects the path again and reopens it for editing with no anchors selected', async () => {
    const { container } = await renderSettled(<StrictMode><ResampleLabDemo /></StrictMode>, { wrapper: withIcons });
    const anchors = countPathAnchors((labPath()!.data as { path: Path }).path);
    expect(window.__weaselTest!.getSelection()).toEqual([LAB_PATH_ID]);
    // Off the path, one click leaves path edit and the next clears the selection.
    click(sceneCanvas(container), 20, 20);
    click(sceneCanvas(container), 20, 20);
    expect(window.__weaselTest!.getSelection()).toEqual([]);

    await userEvent.click(screen.getByRole('button', { name: 'Reset trial' }));
    expect(window.__weaselTest!.getSelection()).toEqual([LAB_PATH_ID]);
    // Open for editing with nothing picked, Delete takes no anchor and leaves the path, which it would delete whole.
    giveKeys(sceneCanvas(container));
    press('Delete', 'Delete');
    expect(countPathAnchors((labPath()!.data as { path: Path }).path)).toBe(anchors);
  });
});
