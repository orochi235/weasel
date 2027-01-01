import { describe, it, expect, vi } from 'vitest';
import type { RenderLayer } from '@weasel-js/core';
import { drawOneLayer } from '@weasel-js/core';
import { attachHud } from './attach';
import { stubCanvas } from './canvasApi.fixture';
import { createHud } from './hud';
import { createText } from './widgets/text';
import type { Widget } from './widget';

const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const DIMS = { width: 400, height: 300, dpr: 1 };

function attached(hud = createHud()) {
  const api = stubCanvas();
  const detach = attachHud(api, hud, { font: 'sans-serif' });
  const paint = (dims = DIMS) => api._layer!.draw(null, VIEW, { ...dims });
  const layerDeps = (dims = DIMS) => api._layer!.deps!(null, VIEW, { ...dims });
  return { hud, paint, layerDeps, detach, layer: api._layer! };
}

function plain(extra: Partial<Widget> = {}): Widget {
  return {
    id: 'plain', bounds: { x: 0, y: 0, width: 10, height: 10 }, hidden: false,
    draw: () => [{ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 } }],
    hitTest: () => false, onPointer: () => {}, dispose: () => {},
    ...extra,
  };
}

describe('attachHud: widget command cache', () => {
  it('invalidates both caches when a widget refills its dependency array', () => {
    const { hud, paint, layerDeps, detach } = attached();
    const entries = [1];
    const draw = vi.fn(() => []);
    hud.add(plain({ deps: () => entries, draw }));
    try {
      const first = layerDeps();
      paint();
      entries[0] = 2;
      const second = layerDeps();
      paint();
      expect(draw).toHaveBeenCalledTimes(2);
      expect(second).not.toBe(first);
      expect(layerDeps()).toBe(second);
      paint();
      expect(draw).toHaveBeenCalledTimes(2);
    } finally {
      detach();
    }
  });

  it('drops a disposed widget from cached drawing when its owner disposes it directly', () => {
    const { hud, paint, layerDeps, detach } = attached();
    let disposed = false;
    const w = plain({ deps: () => [] });
    Object.defineProperty(w, 'disposed', { get: () => disposed });
    hud.add(w);
    try {
      const before = layerDeps();
      expect(paint()).toHaveLength(1);
      disposed = true;
      expect(layerDeps()).not.toBe(before);
      expect(paint()).toHaveLength(0);
    } finally {
      detach();
    }
  });

  it('builds an unchanged text widget once across repaints', () => {
    const { hud, paint } = attached();
    const label = hud.text({ id: 't', x: 10, y: 10, text: 'static label', fontSize: 14 });
    const draw = vi.spyOn(label, 'draw');
    for (let i = 0; i < 10; i++) paint();
    expect(draw).toHaveBeenCalledTimes(1);
  });

  // The renderer's text layout cache is keyed on the runs array's identity,
  // so a rebuilt-but-equal command re-lays out every glyph.
  it('hands the renderer the same command objects while nothing changed', () => {
    const { hud, paint } = attached();
    hud.text({ id: 't', x: 10, y: 10, text: 'static label', fontSize: 14 });
    const a = paint();
    const b = paint();
    expect(b[0]).toBe(a[0]);
  });

  it('rebuilds on the next repaint after a setter, and only then', () => {
    const { hud, paint } = attached();
    const label = hud.text({ id: 't', x: 10, y: 10, text: 'one', fontSize: 14 });
    const draw = vi.spyOn(label, 'draw');
    paint();
    label.setText('two');
    paint(); paint();
    expect(draw).toHaveBeenCalledTimes(2);
    expect(paint()[0]).toMatchObject({ runs: [expect.objectContaining({ text: 'two' })] });
  });

  it('follows a readout rewritten every frame, then holds once it stops', () => {
    // The cache entry is refilled in place and a widget's deps array kept
    // until it changes, so neither may hold a frame's answer over.
    const { hud, paint } = attached();
    const label = hud.text({ id: 't', x: 10, y: 10, text: '0', fontSize: 14 });
    const draw = vi.spyOn(label, 'draw');
    for (let f = 1; f <= 4; f++) {
      label.setText(String(f));
      expect(paint()[0]).toMatchObject({ runs: [expect.objectContaining({ text: String(f) })] });
    }
    const held = paint();
    expect(paint()[0]).toBe(held[0]);
    expect(draw).toHaveBeenCalledTimes(4);
  });

  it('rebuilds when a widget moves', () => {
    const { hud, paint } = attached();
    const label = hud.text({ id: 't', x: 10, y: 10, text: 'one', fontSize: 14 });
    const before = paint()[0];
    label.setBounds({ x: 50, y: 10, width: 0, height: 14 });
    expect(before).toMatchObject({ x: 10 });
    // The text widget refills its one command, so only a redraw moves it.
    expect(paint()[0]).toMatchObject({ x: 50 });
  });

  // A label pinned to the camera moves every frame; only its position changed,
  // so its runs must keep their identity for the layout cache to hold.
  it('keeps a moved text widget\'s runs array', () => {
    const { hud, paint } = attached();
    const label = hud.text({ id: 't', x: 10, y: 10, text: 'one', fontSize: 14 });
    const before = paint()[0] as { runs: unknown };
    label.setBounds({ x: 50, y: 10, width: 0, height: 14 });
    const after = paint()[0] as { runs: unknown };
    expect(after.runs).toBe(before.runs);
    label.setText('two');
    expect((paint()[0] as { runs: unknown }).runs).toBe(before.runs);
    expect(before.runs).toMatchObject([{ text: 'two' }]);
  });

  it('invalidates a bare-factory widget that has no onChange', () => {
    const { hud, paint } = attached();
    const label = createText({ id: 't', x: 0, y: 0, text: 'one', fontSize: 14 });
    hud.add(label);
    paint();
    label.setText('two');
    expect(paint()[0]).toMatchObject({ runs: [expect.objectContaining({ text: 'two' })] });
  });

  it('rebuilds when the canvas resizes', () => {
    const { hud, paint } = attached();
    const draw = vi.fn(() => []);
    hud.add(plain({ draw, deps: () => [] }));
    paint(); paint();
    paint({ width: 800, height: 300, dpr: 1 });
    expect(draw).toHaveBeenCalledTimes(2);
  });

  it('rebuilds when the widget gains or loses focus, or its ring shows', () => {
    const { hud, paint } = attached();
    const draw = vi.fn(() => []);
    const w = plain({ draw, deps: () => [], focusable: true });
    hud.add(w);
    paint();
    hud.focus(w, { visible: false }); paint();
    hud.focus(w, { visible: true }); paint();
    hud.focus(null); paint(); paint();
    expect(draw).toHaveBeenCalledTimes(4);
  });

  it('rebuilds an unfocused widget when the HUD starts or stops showing focus', () => {
    const { hud, paint } = attached();
    const draw = vi.fn(() => []);
    hud.add(plain({ draw, deps: () => [] }));
    const other = plain({ id: 'other', focusable: true });
    hud.add(other);
    paint();
    hud.focus(other, { visible: true }); paint();
    hud.focus(other, { visible: false }); paint(); paint();
    expect(draw).toHaveBeenCalledTimes(3);
  });

  it('rebuilds a button whose hover state changed', () => {
    const { hud, paint } = attached();
    const btn = hud.button({ id: 'b', x: 0, y: 0, width: 40, height: 20, label: 'Go' });
    const rest = paint()[0];
    btn.onPointer({ type: 'hovermove', x: 5, y: 5, native: null });
    expect(paint()[0]).not.toBe(rest);
  });

  it('rebuilds a hand-written widget when its declared deps change', () => {
    const { hud, paint } = attached();
    let value = 1;
    const draw = vi.fn(() => []);
    hud.add(plain({ draw, deps: () => [value] }));
    paint(); paint();
    value = 2;
    paint(); paint();
    expect(draw).toHaveBeenCalledTimes(2);
  });

  it('gives its layer deps that hold while no widget changed, so a canvas can skip it', () => {
    const { hud, layerDeps } = attached();
    const label = hud.text({ id: 't', x: 10, y: 10, text: 'static label', fontSize: 14 });
    const held = layerDeps();
    expect(layerDeps()).toBe(held);
    label.setText('changed');
    expect(layerDeps()).not.toBe(held);
    expect(layerDeps({ ...DIMS, width: 500 })).not.toBe(held);
  });

  it('draws afresh when a widget caches again after drawing uncached', () => {
    const { hud, paint } = attached();
    let color = 'red';
    const w = plain({
      deps: () => [0],
      draw: () => [{ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 1, height: 1 }, fill: { paint: { kind: 'solid', color } } }],
    });
    hud.add(w);
    paint();
    const deps = w.deps;
    delete w.deps;
    color = 'blue';
    paint();
    w.deps = deps;
    expect(paint()[0]).toMatchObject({ fill: { paint: { color: 'blue' } } });
  });

  it('rebuilds a widget that declares no deps on every repaint', () => {
    const { hud, paint } = attached();
    const draw = vi.fn(() => []);
    hud.add(plain({ draw }));
    for (let i = 0; i < 5; i++) paint();
    expect(draw).toHaveBeenCalledTimes(5);
  });
});

describe('attachHud: layer deps', () => {
  /** What a canvas paints of each layer, through one command cache keyed by layer id. */
  const painter = () => {
    const cache = new Map();
    return (l: RenderLayer<unknown>) => drawOneLayer(l, null, VIEW, DIMS, cache);
  };
  const boxAt = (x: number) => ({ id: 'box', x, y: 0, width: 10, height: 10, fill: '#123456' });

  it('draws a HUD attached in place of another between two paints', () => {
    const paint = painter();
    const a = attached(), b = attached();
    a.hud.rect(boxAt(0));
    b.hud.rect(boxAt(50));
    paint(a.layer);
    a.detach();
    expect(paint(b.layer)).toEqual(b.layer.draw(null, VIEW, DIMS));
  });

  it('draws two HUDs attached at once, each its own widgets', () => {
    const paint = painter();
    const a = attached(), b = attached();
    a.hud.rect(boxAt(0));
    b.hud.rect(boxAt(50));
    for (let i = 0; i < 2; i++) for (const { layer } of [a, b]) expect(paint(layer)).toEqual(layer.draw(null, VIEW, DIMS));
  });

  it('reads a widget\'s deps with the focus ring\'s visibility, as its draw does', () => {
    const { hud, layerDeps } = attached();
    let state = 0;
    const w = plain({ focusable: true, deps: (ctx) => (ctx.focusVisible ? [state] : []) });
    hud.add(w);
    hud.focus(w, { visible: true });
    const a = layerDeps();
    state = 1;
    expect(layerDeps()).not.toBe(a);
  });
});
