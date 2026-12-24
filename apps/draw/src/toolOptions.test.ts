import { describe, expect, it, vi } from 'vitest';
import { createMemoryAdapter } from '@weasel-js/storage';
import { createActivePaints } from '@weasel-js/editing';
import { openDrawPrefs } from './prefs';
import { drawToolOptionValues } from './toolOptions';

describe('drawToolOptionValues', () => {
  it("keeps each brush's options as prefs, so they outlive a reload", async () => {
    const backing = new Map<string, unknown>();
    const prefs = openDrawPrefs(createMemoryAdapter(backing));
    const values = drawToolOptionValues(prefs);
    expect(values.get('knead')).toEqual({ radiusPx: 40, strength: 0.6 });
    values.set('knead', 'radiusPx', 64);
    values.set('sand', 'tolerance', 3);
    await prefs.flush();
    const reopened = drawToolOptionValues(openDrawPrefs(createMemoryAdapter(backing)));
    expect(reopened.get('knead').radiusPx).toBe(64);
    expect(reopened.get('sand').tolerance).toBe(3);
  });

  it("keeps the lasso's Selects option as a pref", async () => {
    const backing = new Map<string, unknown>();
    const prefs = openDrawPrefs(createMemoryAdapter(backing));
    const values = drawToolOptionValues(prefs);
    expect(values.get('lasso').mode).toBe('intersect');
    values.set('lasso', 'mode', 'enclosed');
    expect(values.get('lasso').mode).toBe('enclosed');
    await prefs.flush();
    expect(drawToolOptionValues(openDrawPrefs(createMemoryAdapter(backing))).get('lasso').mode).toBe('enclosed');
  });

  it('tells a prefs subscriber of a paint swap and a reset once each', () => {
    const prefs = openDrawPrefs(createMemoryAdapter(new Map()));
    const paints = createActivePaints({ values: drawToolOptionValues(prefs) });
    paints.setFillColor('#ff0000');
    paints.setStrokeColor('#0000ff');
    const heard = vi.fn();
    prefs.subscribe(heard);
    paints.swap();
    expect(heard).toHaveBeenCalledTimes(1);
    paints.reset();
    expect(heard).toHaveBeenCalledTimes(2);
  });

  it('answers the same values for a prefs store whichever stores were asked for between', () => {
    const a = openDrawPrefs(createMemoryAdapter(new Map()));
    const b = openDrawPrefs(createMemoryAdapter(new Map()));
    const first = drawToolOptionValues(a);
    expect(drawToolOptionValues(b)).not.toBe(first);
    expect(drawToolOptionValues(a)).toBe(first);
  });
});
