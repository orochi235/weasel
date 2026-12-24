import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { pathToAnchors, type PolygonPath } from '@weasel-js/core';
import { giveKeys } from '@weasel-js/react/testing/giveKeys';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { StrictMode } from 'react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ResampleLabDemo } from '../ResampleLabDemo';
import { LAB_PATH_ID } from '../pathEditLabScene';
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

const anchors = () =>
  pathToAnchors((window.__weaselTest!.getScene().nodes.find((n) => n.id === LAB_PATH_ID)!.data as { path: PolygonPath }).path)
    .anchors[0].length;

describe('ResampleLabDemo', () => {
  it('runs Resample from its button, then reruns it in place from the last-operation panel', async () => {
    const { getByRole } = await renderSettled(<StrictMode><ResampleLabDemo /></StrictMode>, { wrapper: withIcons });
    expect(anchors()).toBe(6);
    expect(screen.queryByRole('region', { name: 'Resample' })).toBeNull();
    await userEvent.click(getByRole('button', { name: 'Resample' }));
    const panel = within(screen.getByRole('region', { name: 'Resample' }));
    const count = panel.getByRole('spinbutton', { name: 'Anchors' });
    await userEvent.clear(count);
    await userEvent.type(count, '12{Enter}');
    // 12 asked for, and more where a piece had to be halved to hold tolerance.
    const twelve = anchors();
    expect(twelve).toBeGreaterThanOrEqual(12);
    await userEvent.clear(count);
    await userEvent.type(count, '24{Enter}');
    expect(anchors()).toBeGreaterThanOrEqual(24);
    // Rerun from the original path, not from the 24: the same result as the first time at 12.
    await userEvent.clear(count);
    await userEvent.type(count, '12{Enter}');
    expect(anchors()).toBe(twelve);
  });

  it('grays out Resample while no path is selected', async () => {
    const { container } = await renderSettled(<StrictMode><ResampleLabDemo /></StrictMode>, { wrapper: withIcons });
    const canvas = sceneCanvas(container);
    // A disabled kit button stays focusable, so it says so through aria-disabled.
    const disabled = () => screen.getByRole('button', { name: 'Resample' }).getAttribute('aria-disabled') === 'true';
    expect(disabled()).toBe(false);
    giveKeys(canvas);
    press('Escape', 'Escape');
    click(canvas, 720, 40);
    expect(window.__weaselTest!.getSelection()).toEqual([]);
    expect(disabled()).toBe(true);
    click(canvas, 660, 200);
    expect(window.__weaselTest!.getSelection()).toEqual([LAB_PATH_ID]);
    expect(disabled()).toBe(false);
  });
});
