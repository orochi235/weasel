/**
 * A layer that draws other layers passes their `subscribe` through, so
 * wrapping a layer never silences what repaints it.
 */
import { describe, it, expect, vi } from 'vitest';
import type { RenderLayer } from '@weasel-js/core';
import { createTiledLayer } from './createTiledLayer';
import { createParallaxLayer } from './createParallaxLayer';
import type { ParallaxSource } from './createParallaxPlane';

function source() {
  const listeners = new Set<() => void>();
  const layer: RenderLayer<unknown> = {
    id: 'src',
    label: 'src',
    draw: () => [],
    subscribe: (l) => { listeners.add(l); return () => { listeners.delete(l); }; },
  };
  return { layer, notify: () => { for (const l of [...listeners]) l(); }, count: () => listeners.size };
}

const wrappers: [string, (src: RenderLayer<unknown>) => RenderLayer<unknown>][] = [
  ['createTiledLayer', (src) => createTiledLayer({ id: 't', label: 't', source: [src], period: 100 })],
  ['createParallaxLayer', (src) => createParallaxLayer({ id: 'p', label: 'p', source: [src], parallax: { pan: 0.5 } })],
];

describe.each(wrappers)('%s', (_name, wrap) => {
  it("forwards its source's notifications and unsubscribes from it", () => {
    const src = source();
    const wrapped = wrap(src.layer);
    const listener = vi.fn();
    const off = wrapped.subscribe!(listener);
    src.notify();
    expect(listener).toHaveBeenCalledOnce();
    off();
    expect(src.count()).toBe(0);
  });
});

describe('createParallaxLayer over a plane that can change', () => {
  const over = (src: RenderLayer<unknown>, subscribe: ParallaxSource['subscribe']) =>
    createParallaxLayer({ id: 'p', label: 'p', source: [src], parallax: { get: () => ({ pan: 0.5 }), subscribe } });

  it('leaves no source subscribed when the plane fails to subscribe', () => {
    const src = source();
    const wrapped = over(src.layer, () => { throw new Error('plane'); });
    expect(() => wrapped.subscribe!(() => {})).toThrow('plane');
    expect(src.count()).toBe(0);
  });

  it('unsubscribes from the plane when a source fails to unsubscribe, and rethrows', () => {
    const plane = source();
    const failing: RenderLayer<unknown> = { ...source().layer, subscribe: () => () => { throw new Error('source'); } };
    const off = over(failing, plane.layer.subscribe!).subscribe!(() => {});
    expect(plane.count()).toBe(1);
    expect(off).toThrow('source');
    expect(plane.count()).toBe(0);
  });
});
