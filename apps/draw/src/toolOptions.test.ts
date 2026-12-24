import { describe, expect, it, vi } from 'vitest';
import { createMemoryAdapter } from '@weasel-js/storage';
import { createActivePaints } from '@weasel-js/editing';
import { openDrawPrefs } from './prefs';
import { drawToolOptionsNow, drawToolOptionValues, holdDrawToolOptions } from './toolOptions';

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

  it("reads and writes a held layer in place of the prefs, and leaves the user's own as they were once it drops", async () => {
    const backing = new Map<string, unknown>();
    const prefs = openDrawPrefs(createMemoryAdapter(backing));
    const values = drawToolOptionValues(prefs);
    values.set('polygon', 'sides', 7);
    const heard = vi.fn();
    values.subscribe(heard);
    const release = holdDrawToolOptions({ polygon: { sides: 5 }, gone: { x: 1 }, sand: { tolerance: 3, notAKey: 1 } }, prefs);
    expect(heard).toHaveBeenCalled();
    expect(values.get('polygon').sides).toBe(5);
    expect(values.get('sand')).toEqual({ tolerance: 3 });
    expect(drawToolOptionsNow(prefs)['polygon']).toEqual({ sides: 5 });
    expect(drawToolOptionsNow(prefs)).not.toHaveProperty('gone');
    values.set('polygon', 'sides', 9);
    expect(values.get('polygon').sides).toBe(9);
    release();
    expect(values.get('polygon').sides).toBe(7);
    await prefs.flush();
    expect(drawToolOptionValues(openDrawPrefs(createMemoryAdapter(backing))).get('polygon').sides).toBe(7);
  });
});
