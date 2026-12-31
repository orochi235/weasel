import { describe, it, expect, vi } from 'vitest';
import { rememberBackend } from '@weasel-js/core/testing/canvas';
import { createHud } from '../hud';
import { createLoupe } from './createLoupe';
import type { RenderLayer } from '@weasel-js/core';

const source: RenderLayer<unknown>[] = [{
  id: 'src', label: 'src', space: 'world',
  draw: () => [{ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 }, fill: { paint: { kind: 'solid', color: '#0f0' } } }],
}];

describe('createLoupe, hidden and shown again', () => {
  it('reports no color while hidden, and the color under its aim once shown again', () => {
    const hud = createHud();
    const subs = new Set<() => void>();
    hud.bind({ requestRedraw: () => {}, subscribeFrame: (fn) => { subs.add(fn); return () => { subs.delete(fn); }; } });
    const frame = (): void => { for (const fn of [...subs]) fn(); };
    const el = document.createElement('canvas');
    el.width = 800; el.height = 600;
    vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(
      { left: 0, top: 0, width: 800, height: 600, right: 800, bottom: 600, x: 0, y: 0, toJSON: () => ({}) } as DOMRect,
    );
    rememberBackend(el, 'webgl2');
    vi.spyOn(el, 'getContext').mockReturnValue({
      drawingBufferHeight: el.height, RGBA: 0x1908, UNSIGNED_BYTE: 0x1401,
      getParameter: () => null, bindBuffer: () => {}, pixelStorei: () => {},
      readPixels: (_x: number, _y: number, _w: number, _h: number, _f: number, _t: number, buf: Uint8Array) => {
        buf[0] = 0xff; buf[1] = 0xff; buf[2] = 0xff; buf[3] = 255;
      },
    } as unknown as WebGL2RenderingContext);
    const onColorChange = vi.fn();
    const loupe = createLoupe({ hud, canvas: el, source, requestRedraw: () => {}, onColorChange });
    loupe.aimAt({ x: 400, y: 300 });
    frame();
    loupe.window.setHidden(true);
    frame();
    expect(loupe.color).toBeNull();
    loupe.window.setHidden(false);
    frame();
    expect(loupe.color).toBe('#ffffff');
    expect(onColorChange.mock.calls).toEqual([['#ffffff'], [null], ['#ffffff']]);
  });
});
