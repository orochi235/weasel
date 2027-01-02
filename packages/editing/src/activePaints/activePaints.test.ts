import { describe, it, expect, vi } from 'vitest';
import { createToolOptionValues, SHARED_TOOL_OPTIONS } from '@weasel-js/routing';
import { createActivePaints } from './activePaints';

describe('createActivePaints', () => {
  it('restores the saved paint from a synchronous notification', () => {
    const paints = createActivePaints({ initial: { fill: { color: 'red' } } });
    const off = paints.subscribe(() => {
      if (paints.get().fill === null) paints.toggleNone('fill');
    });
    paints.toggleNone('fill');
    expect(paints.get().fill).toEqual({ color: 'red' });
    off();
  });

  it('keeps saved paint in the backing store during a temporary layer', () => {
    const base = createToolOptionValues();
    const layer = createToolOptionValues();
    const listeners = new Set<() => void>();
    let current = base;
    const paints = createActivePaints({
      initial: { fill: { color: 'red' } },
      values: {
        backingFor: () => ({ current, base }),
        get: (owner) => current.get(owner),
        set: (owner, key, value) => current.set(owner, key, value),
        subscribe(fn) {
          listeners.add(fn);
          return () => { listeners.delete(fn); };
        },
      },
    });
    const switchTo = (store: typeof base) => {
      current = store;
      for (const tell of [...listeners]) tell();
    };
    paints.toggleNone('fill');
    layer.set(SHARED_TOOL_OPTIONS, 'fill', { color: 'blue' });
    switchTo(layer);
    paints.toggleNone('fill');
    paints.setFill({ color: 'green' });
    switchTo(base);
    expect(paints.toggleNone('fill')).toEqual({ color: 'red' });

    paints.toggleNone('fill');
    switchTo(layer);
    base.set(SHARED_TOOL_OPTIONS, 'fill', { color: 'black' });
    base.set(SHARED_TOOL_OPTIONS, 'fill', null);
    switchTo(base);
    expect(paints.toggleNone('fill')).toEqual({ color: '#ffffff' });
  });

  it('reset returns fill to white and stroke to black', () => {
    const p = createActivePaints();
    p.setFillColor('#123456ff');
    p.setStrokeColor('#abcdefff');
    expect(p.reset()).toEqual({ fill: { color: '#ffffff' }, stroke: { color: '#000000' } });
    expect(p.get()).toMatchObject({ fill: { color: '#ffffff' }, stroke: { color: '#000000' } });
  });

  it('reset sets the paints it is given, and the defaults it was made with for the rest', () => {
    const p = createActivePaints({ defaults: { stroke: { kind: 'solid', color: '#ff0000' } } });
    p.reset({ fill: null });
    expect(p.get()).toMatchObject({ fill: null, stroke: { color: '#ff0000' } });
  });

  it('keeps the paints as the shared fill and stroke tool options', () => {
    const values = createToolOptionValues();
    const p = createActivePaints({ values });
    p.setFillColor('#aaaaaa');
    expect(values.get(SHARED_TOOL_OPTIONS).fill).toEqual({ color: '#aaaaaa' });
    values.set(SHARED_TOOL_OPTIONS, 'stroke', null);
    expect(p.get().stroke).toBeNull();
  });

  it('writes its initial paints into the values that hold none, so the shape tools draw with them', () => {
    const values = createToolOptionValues();
    values.set(SHARED_TOOL_OPTIONS, 'stroke', null);
    createActivePaints({ values, initial: { fill: { kind: 'solid', color: '#7ab8d4' }, stroke: { kind: 'solid', color: '#ff0000' } } });
    expect(values.get(SHARED_TOOL_OPTIONS)).toEqual({ fill: { color: '#7ab8d4' }, stroke: null });
  });

  it('reads its initial paints while the values hold none', () => {
    const p = createActivePaints({ initial: { fill: { kind: 'solid', color: '#7ab8d4' } } });
    expect(p.get().fill).toEqual({ color: '#7ab8d4' });
    p.reset();
    expect(p.get().fill).toEqual({ color: '#ffffff' });
  });

  it('swap exchanges fill and stroke', () => {
    const p = createActivePaints();
    p.setFillColor('#aaaaaaff');
    p.setStrokeColor('#bbbbbbff');
    expect(p.swap()).toEqual({ fill: { color: '#bbbbbb' }, stroke: { color: '#aaaaaa' } });
    expect(p.get()).toMatchObject({ fill: { color: '#bbbbbb' }, stroke: { color: '#aaaaaa' } });
  });

  it('swapFocus toggles the focused side, and tells subscribers', () => {
    const p = createActivePaints();
    const heard = vi.fn();
    p.subscribe(heard);
    expect(p.get().focused).toBe('fill');
    p.swapFocus();
    expect(p.get().focused).toBe('stroke');
    expect(heard).toHaveBeenCalledOnce();
    p.swapFocus();
    expect(p.get().focused).toBe('fill');
  });

  it('answers the same state until something changes', () => {
    const p = createActivePaints();
    expect(p.get()).toBe(p.get());
  });

  it('toggleFocusedNone flips between the default and none', () => {
    const p = createActivePaints();
    expect(p.toggleFocusedNone()).toEqual({ slot: 'fill', paint: null });
    expect(p.get().fill).toBeNull();
    p.toggleFocusedNone();
    expect(p.get().fill).toEqual({ color: '#ffffff' });
  });

  it('toggleNone flips the named slot, whichever has focus, back to the paint it is given', () => {
    const p = createActivePaints();
    p.toggleNone('stroke');
    expect(p.get().stroke).toBeNull();
    expect(p.get().fill).toEqual({ color: '#ffffff' });
    p.toggleNone('stroke', { kind: 'solid', color: '#00ff00' });
    expect(p.get().stroke).toEqual({ color: '#00ff00' });
  });

  it('normalizes an 8-digit color it is given, as it does a 6-digit one', () => {
    const p = createActivePaints();
    p.setFillColor('#FF8800CC');
    expect(p.get().fill).toEqual({ color: '#ff8800', opacity: 0.8 });
  });

  it("keeps a paint's opacity when a 6-digit color replaces it, and reads it as the alpha", () => {
    const values = createToolOptionValues();
    values.set(SHARED_TOOL_OPTIONS, 'fill', { color: '#336699', opacity: 0.4 });
    const p = createActivePaints({ values });
    expect(p.get().focusedAlpha).toBeCloseTo(0.4, 5);
    p.setFocusedColor('#ff0000');
    expect(p.get().fill).toEqual({ color: '#ff0000', opacity: 0.4 });
    p.setFocusedAlpha(0.5);
    expect(p.get().fill).toEqual({ color: '#ff0000', opacity: 0.5 });
    p.setFocusedAlpha(1);
    expect(p.get().fill).toEqual({ color: '#ff0000' });
  });

  it('reads an alpha held in the hex, and writes it back as opacity', () => {
    const values = createToolOptionValues();
    values.set(SHARED_TOOL_OPTIONS, 'fill', { kind: 'solid', color: '#33669980' });
    const p = createActivePaints({ values });
    expect(p.get().focusedAlpha).toBeCloseTo(128 / 255, 5);
    p.setFocusedColor('#ff0000');
    expect(p.get().fill).toEqual({ color: '#ff0000', opacity: 128 / 255 });
  });

  it('stores a paint set whole in the same spelling as one set by color', () => {
    const p = createActivePaints();
    p.setFill({ kind: 'solid', color: '#ff000080' });
    p.setStroke({ kind: 'solid', color: '#FF0000' });
    expect(p.get().fill).toEqual({ color: '#ff0000', opacity: 128 / 255 });
    expect(p.get().stroke).toEqual({ color: '#ff0000' });
    p.setFocused({ kind: 'solid', color: '#00ff0080' });
    expect(p.get().fill).toEqual({ color: '#00ff00', opacity: 128 / 255 });
  });

  it('toggles a paint back to what it was before none, not to its default', () => {
    const p = createActivePaints();
    p.setFillColor('#ff0000');
    p.toggleFocusedNone();
    expect(p.get().fill).toBeNull();
    p.toggleFocusedNone();
    expect(p.get().fill).toEqual({ color: '#ff0000' });
  });

  it('restores the default to a none set any way but its toggle', () => {
    const paints = createActivePaints();
    paints.setFillColor('#ff0000');
    paints.toggleNone('fill');
    paints.reset({ fill: { color: '#0000ff' } });
    paints.setFill(null);
    expect(paints.toggleNone('fill')).toEqual({ color: '#ffffff' });
  });

  it.each([{ color: '#00ff00' }, undefined])('forgets a saved paint after an external change to %s', (change) => {
    const values = createToolOptionValues();
    const paints = createActivePaints({ values });
    paints.setFillColor('#ff0000');
    paints.toggleNone('fill');
    values.set(SHARED_TOOL_OPTIONS, 'fill', change);
    values.set(SHARED_TOOL_OPTIONS, 'fill', null);
    expect(paints.toggleNone('fill')).toEqual({ color: '#ffffff' });
  });

  it('listens only while a toggle has a paint to restore', () => {
    const values = createToolOptionValues();
    const unsubscribe = vi.fn();
    const subscribe = vi.fn((listener: () => void) => {
      const off = values.subscribe(listener);
      return () => { off(); unsubscribe(); };
    });
    const paints = createActivePaints({ values: { ...values, subscribe }, initial: { stroke: { color: '#111111' } } });
    expect(subscribe).not.toHaveBeenCalled();
    paints.toggleNone('fill');
    paints.toggleNone('stroke');
    expect(subscribe).toHaveBeenCalledOnce();
    paints.toggleNone('fill');
    expect(unsubscribe).not.toHaveBeenCalled();
    paints.toggleNone('stroke');
    expect(unsubscribe).toHaveBeenCalledOnce();
  });

  it('tells a subscriber of a swap once, with both paints already exchanged', () => {
    const p = createActivePaints();
    p.setFillColor('#ff0000');
    p.setStrokeColor('#0000ff');
    const seen: unknown[] = [];
    p.subscribe(() => seen.push({ fill: p.get().fill, stroke: p.get().stroke }));
    p.swap();
    expect(seen).toEqual([{ fill: { color: '#0000ff' }, stroke: { color: '#ff0000' } }]);
  });

  it('tells a subscriber of the store itself of the starting paints, a swap, and a reset once each', () => {
    const values = createToolOptionValues();
    const heard = vi.fn();
    values.subscribe(heard);
    const p = createActivePaints({ values });
    expect(heard).toHaveBeenCalledTimes(1);
    p.swap();
    expect(heard).toHaveBeenCalledTimes(2);
    expect(values.get(SHARED_TOOL_OPTIONS)).toMatchObject({ fill: { color: '#000000' }, stroke: { color: '#ffffff' } });
    p.reset();
    expect(heard).toHaveBeenCalledTimes(3);
  });

  it('tells its own subscribers of a swap once over a store with no batch', () => {
    const { get, set, subscribe } = createToolOptionValues();
    const p = createActivePaints({ values: { get, set, subscribe } });
    const heard = vi.fn();
    p.subscribe(heard);
    p.swap();
    expect(heard).toHaveBeenCalledOnce();
  });
});
