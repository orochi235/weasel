import { renderHook } from '@testing-library/react';
import type { View } from '@weasel-js/core';
import { describe, expect, it, vi } from 'vitest';
import type { CameraContextValue } from '../canvas/CameraInput';
import { overviewKeysFor, useOverviewKeys, viewForKey } from './overviewKeys';

// A camera at zoom 2 over a 400×300 host: a visible rect 200×150 world units wide.
const view = { x: 100, y: 50, scale: { x: 2, y: 2 } };
const host = { width: 400, height: 300 };

describe('viewForKey', () => {
  it('moves the visible rect a tenth of its extent for each arrow', () => {
    expect(viewForKey('ArrowRight', view, host, null)).toMatchObject({ x: 120, y: 50 });
    expect(viewForKey('ArrowLeft', view, host, null)).toMatchObject({ x: 80, y: 50 });
    expect(viewForKey('ArrowDown', view, host, null)).toMatchObject({ x: 100, y: 65 });
    expect(viewForKey('ArrowUp', view, host, null)).toMatchObject({ x: 100, y: 35 });
  });

  it('centers the visible rect on the content for Home', () => {
    const content = { x: 0, y: 0, width: 400, height: 300 };
    expect(viewForKey('Home', view, host, content)).toEqual({ x: 100, y: 75, scale: view.scale });
  });

  it('answers no other key, and nothing before the host has a size', () => {
    expect(viewForKey('a', view, host, null)).toBeNull();
    expect(viewForKey('ArrowRight', view, null, null)).toBeNull();
  });
});

describe('useOverviewKeys', () => {
  function mounted() {
    const box = document.createElement('div');
    const field = document.createElement('input');
    box.append(field);
    document.body.append(box);
    const set = vi.fn();
    const camera = {
      view: { get: (): View => view, set, hostSize: () => host },
      frame: { originPx: { x: 0, y: 0 }, yDir: 1 },
      element: () => null,
    } as unknown as CameraContextValue;
    renderHook(() => useOverviewKeys({ current: box }, camera, null));
    const press = (target: Element, key: string) => {
      const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
      target.dispatchEvent(e);
      return e;
    };
    return { box, field, set, press };
  }

  it('moves the camera for a key pressed on the box', () => {
    const { box, set, press } = mounted();
    expect(press(box, 'ArrowRight').defaultPrevented).toBe(true);
    expect(set).toHaveBeenCalledOnce();
  });

  it('leaves a key pressed in a control inside the box to that control', () => {
    const { field, set, press } = mounted();
    expect(press(field, 'Home').defaultPrevented).toBe(false);
    expect(press(field, 'ArrowLeft').defaultPrevented).toBe(false);
    expect(set).not.toHaveBeenCalled();
  });
});

describe('overviewKeysFor', () => {
  it('lists Home only for an overview that knows the content it would center on', () => {
    expect(overviewKeysFor(true).split(' ')).toContain('Home');
    expect(overviewKeysFor(false).split(' ')).not.toContain('Home');
  });
});
