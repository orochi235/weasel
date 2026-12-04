/**
 * The color keys ride the canvas's dispatcher: D resets, X swaps, Shift+X swaps focus, and / toggles the focused
 * paint to none; each but Shift+X paints the selection with what it set.
 */
import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest';
import { act, cleanup } from '@testing-library/react';
import { renderWithKeys as render } from '@weasel-js/react/testing/giveKeys';
import { SceneCanvas, createScene } from '@weasel-js/core';
import { createActivePaintsContribution } from './actions';
import { createActivePaints } from './activePaints';
import * as presets from '../presets';

beforeAll(() => {
  const proto = HTMLCanvasElement.prototype as unknown as { getContext: (...args: unknown[]) => unknown };
  proto.getContext = vi.fn(() => null);
});
afterEach(() => cleanup());

const WHITE = { color: '#ffffff' };
const BLACK = { color: '#000000' };

function setup() {
  const paints = createActivePaints();
  const paint = vi.fn();
  const scene = createScene<object, 'main', { x: number; y: number; width: number; height: number }>(
    { systemLayers: [{ id: 'main' }] },
  );
  const ambient = [createActivePaintsContribution(() => paints, () => paint)];
  render(<SceneCanvas features={[presets.draw]} scene={scene} layers={{}} width={64} height={64} ambient={ambient} />);
  const key = (key: string, init: KeyboardEventInit = {}) => act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...init }));
  });
  return { paints, paint, key };
}

describe('color keys', () => {
  it('X swaps fill and stroke, and paints the selection with both as one edit', () => {
    const t = setup();
    t.key('x');
    expect(t.paints.get()).toMatchObject({ fill: BLACK, stroke: WHITE, focused: 'fill' });
    expect(t.paint).toHaveBeenCalledExactlyOnceWith({ fill: BLACK, stroke: WHITE }, 'Swap fill and stroke');
  });

  it('Shift+X swaps which paint is focused, and paints nothing', () => {
    const t = setup();
    t.key('X', { shiftKey: true });
    expect(t.paints.get()).toMatchObject({ fill: WHITE, stroke: BLACK, focused: 'stroke' });
    expect(t.paint).not.toHaveBeenCalled();
  });

  it('D resets both paints and paints the selection with them', () => {
    const t = setup();
    t.paints.setFillColor('#123456');
    t.key('d');
    expect(t.paints.get().fill).toEqual(WHITE);
    expect(t.paint).toHaveBeenCalledExactlyOnceWith({ fill: WHITE, stroke: BLACK }, 'Reset colors');
  });

  it('/ toggles the focused paint to none and paints the selection with it', () => {
    const t = setup();
    t.paints.setFocus('stroke');
    t.key('/');
    expect(t.paints.get().stroke).toBeNull();
    expect(t.paint).toHaveBeenCalledExactlyOnceWith({ stroke: null }, 'Set stroke');
  });

  it('leaves Cmd+D to transform again', () => {
    const t = setup();
    t.paints.setFillColor('#123456');
    t.key('d', { metaKey: true });
    expect(t.paints.get().fill).toEqual({ color: '#123456' });
  });
});
