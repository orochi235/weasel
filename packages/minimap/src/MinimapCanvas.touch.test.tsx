/**
 * A finger dragging or pinching the minimap moves the main camera, so the
 * browser must not take the touch to pan or zoom the page. jsdom resolves no
 * `:where()` rule, so this asserts the marker core's surface rule keys on.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { createScene } from '@weasel-js/core';
import { MinimapCanvas } from './MinimapCanvas';

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as unknown as HTMLCanvasElement['getContext'];
});

describe('<MinimapCanvas> and the browser’s touch handling', () => {
  it('keeps touch for itself', () => {
    const { container } = render(
      <MinimapCanvas
        scene={createScene({ systemLayers: [{ id: 'main' }] })} mainView={{ x: 0, y: 0, scale: { x: 1, y: 1 } }}
        mainViewDims={{ width: 400, height: 300 }} onMainViewChange={() => {}} width={100} height={100}
      />,
    );
    expect(container.querySelector('canvas')!.hasAttribute('data-wzl-input')).toBe(true);
  });
});
