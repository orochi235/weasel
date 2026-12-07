import { afterEach, describe, expect, it, vi } from 'vitest';
import { presentRange } from './composite';
import { percent } from './kinds/proportion';
import { decimal } from './kinds/plain';
import { parseAs, present } from './present';
import { retag, tag } from './quantity';
import { rarityTones, toneAt, withTones, type Tones } from './tones';
import { unit } from './kinds/measure';
import { qty } from './view';

const RARITY = rarityTones();

describe('stepped tones', () => {
  it('take the last stop at or below the value, a seam belonging to the stop it starts', () => {
    expect([0, 0.1, 0.25, 0.5, 0.89, 0.9, 0.93, 1].map((v) => toneAt(RARITY, v)?.name)).toEqual([
      'common', 'common', 'uncommon', 'rare', 'epic', 'legendary', 'legendary', 'legendary',
    ]);
    expect(toneAt(RARITY, 0.93)).toEqual({ color: '#e8820c', name: 'legendary', index: 4 });
  });

  it('clamp to the end colors past either end and at ±Infinity, and give NaN none', () => {
    expect(toneAt(RARITY, -3)?.index).toBe(0);
    expect(toneAt(RARITY, 7)?.index).toBe(4);
    expect(toneAt(RARITY, -Infinity)?.index).toBe(0);
    expect(toneAt(RARITY, Infinity)?.index).toBe(4);
    expect(toneAt(RARITY, NaN)).toBeUndefined();
    expect(toneAt({ stops: [] }, 1)).toBeUndefined();
  });

  it('give a value on a decimal seam of `over` the stop starting there', () => {
    const tones: Tones = { over: [0.1, 0.5], stops: [{ from: 0, data: { color: 'blue' } }, { from: 0.5, data: { color: 'red' } }] };
    expect(toneAt(tones, 0.3)?.color).toBe('red');
    expect(toneAt(tones, 0.2999999)?.color).toBe('blue');
  });

  it('tone every value over a range with an infinite end', () => {
    expect(toneAt(rarityTones([0, Infinity]), Infinity)?.name).toBe('legendary');
    expect(toneAt(rarityTones([0, Infinity]), 50)?.name).toBe('common');
    expect(toneAt(rarityTones([-Infinity, 100]), 50)?.name).toBe('legendary');
    expect(toneAt(rarityTones([-Infinity, 100]), -Infinity)?.name).toBe('common');
    expect(toneAt(rarityTones([-Infinity, 100]), 200)?.name).toBe('legendary');
    expect(toneAt(rarityTones([-Infinity, Infinity]), 0)?.name).toBe('rare');
    expect(toneAt(rarityTones([Infinity, 0]), 50)?.name).toBe('legendary');
    expect(toneAt(rarityTones([0, Infinity]), NaN)).toBeUndefined();
  });

  it('give NaN no tone over a range of zero width', () => {
    expect(toneAt(rarityTones([5, 5]), NaN)).toBeUndefined();
    expect(toneAt(rarityTones([5, 5]), 6)?.name).toBe('legendary');
  });

  it('place stops by value without `over`, and by fraction of it with', () => {
    const hot: Tones = { stops: [{ from: 0, data: { color: 'blue' } }, { from: 30, data: { color: 'red' } }] };
    expect(toneAt(hot, 29)?.color).toBe('blue');
    expect(toneAt(hot, 30)?.color).toBe('red');
    const over = rarityTones([0, 200]);
    expect(toneAt(over, 185)?.name).toBe('legendary');
    expect(toneAt(over, 99)?.name).toBe('uncommon');
  });
});

describe('blended tones', () => {
  const ramp: Tones = {
    blend: true,
    stops: [
      { from: 0, data: { color: '#000000', name: 'low' } },
      { from: 10, data: { color: '#ffffff', name: 'high' } },
    ],
  };

  afterEach(() => vi.restoreAllMocks());

  it('mix neighboring colors, naming the stop at or below the value', () => {
    const mid = toneAt(ramp, 5)!;
    expect(mid.name).toBe('low');
    expect(mid.index).toBe(0);
    expect(mid.color).not.toBe('#000000');
    expect(mid.color).not.toBe('#ffffff');
    expect(mid.color).toMatch(/^#([0-9a-f]{2})\1\1$/);
  });

  it('show a stop’s own color on it and the end colors past the ends', () => {
    expect(toneAt(ramp, 0)?.color).toBe('#000000');
    expect(toneAt(ramp, -5)?.color).toBe('#000000');
    expect(toneAt(ramp, 10)?.color).toBe('#ffffff');
    expect(toneAt(ramp, Infinity)?.color).toBe('#ffffff');
  });

  it('keep the first stop’s color across a band unbounded below', () => {
    const open: Tones = { blend: true, stops: [{ from: -Infinity, data: { color: '#000000' } }, { from: 0, data: { color: '#ffffff' } }] };
    expect(toneAt(open, -5)?.color).toBe('#000000');
    expect(toneAt(open, -1e300)?.color).toBe('#000000');
  });

  it('step, and warn once, where a color does not parse', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const vars: Tones = { blend: true, stops: [{ from: 0, data: { color: 'var(--a)' } }, { from: 1, data: { color: 'red' } }] };
    expect(toneAt(vars, 0.5)?.color).toBe('var(--a)');
    expect(toneAt(vars, 0.7)?.color).toBe('var(--a)');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toContain('var(--a)');
  });
});

describe('a toned display', () => {
  const display = withTones(percent(), RARITY);

  it('reports the tone, marks the html with its name and no style, and speaks the name', () => {
    const plain = present(0.93, percent());
    const toned = present(0.93, display);
    expect(toned.tone).toEqual({ color: '#e8820c', name: 'legendary', index: 4 });
    expect(toned.text).toBe(plain.text);
    expect(toned.spoken).toBe('93 percent, legendary');
    expect(toned.html).toBe(plain.html.replace('<data value="0.93"', '<data value="0.93" data-tone="legendary"'));
    expect(toned.html).not.toContain('style');
  });

  it('marks an unnamed stop by its index, and keeps the name unspoken on request', () => {
    const unnamed: Tones = { stops: [{ from: 0, data: { color: 'red' } }, { from: 5, data: { color: 'blue' } }] };
    expect(present(7, withTones(decimal(), unnamed)).html).toContain('data-tone="1"');
    expect(present(7, withTones(decimal(), unnamed)).spoken).toBe('7');
    expect(present(0.93, withTones(percent(), { ...RARITY, speak: false })).spoken).toBe(present(0.93, percent()).spoken);
  });

  it('leaves typed text reading back as before', () => {
    expect(parseAs('93%', display)).toBe(parseAs('93%', percent()));
  });

  it('tones ±Infinity at the end colors', () => {
    expect(present(Infinity, display).tone?.name).toBe('legendary');
    expect(present(-Infinity, display).html).toContain('data-tone="common"');
  });

  it('survives JSON and retag', () => {
    const q = tag(0.3, display);
    const back = JSON.parse(JSON.stringify(q));
    expect(present(back).tone?.name).toBe('uncommon');
    expect(present(retag(q, 0.95)).tone?.name).toBe('legendary');
  });

  it('reaches the view and both ends of a range', () => {
    const view = qty(0.6, display);
    expect(view.tone?.name).toBe('rare');
    expect(view.html).toContain('data-tone="rare"');
    const range = presentRange(0.1, 0.95, display);
    expect(range.html).toContain('data-tone="common"');
    expect(range.html).toContain('data-tone="legendary"');
  });
});

describe('tones through a unit conversion', () => {
  const TEMPERATURE = { base: 'degC', units: { degC: 1, degF: { factor: 5 / 9, offset: -160 / 9 } } };
  const stops = [{ from: 0, data: { color: 'blue', name: 'cold' } }, { from: 25, data: { color: 'red', name: 'hot' } }];

  it('keeps the tone a value had, its stops rescaled into the new unit', () => {
    const warm = qty(tag(20, withTones(unit(), { stops }), 'degC')).to('degF', TEMPERATURE);
    expect(warm.value).toBeCloseTo(68);
    expect(warm.tone?.name).toBe('cold');
    expect(qty(tag(30, withTones(unit(), { stops }), 'degC')).to('degF', TEMPERATURE).tone?.name).toBe('hot');
  });

  it('keeps every amount\'s tone through a conversion that reverses the axis', () => {
    const AXIS = { base: 'up', units: { up: 1, down: -1 } };
    const steps = [{ from: 0, data: { color: 'blue', name: 'low' } }, { from: 10, data: { color: 'red', name: 'high' } }];
    for (const n of [-5, 5, 20]) {
      const before = qty(tag(n, withTones(unit(), { stops: steps }), 'up'));
      expect(before.to('down', AXIS).tone?.name).toBe(before.tone?.name);
    }
    const hex = [{ from: 0, data: { color: '#0000ff' } }, { from: 10, data: { color: '#ff0000' } }];
    const blended = qty(tag(2.5, withTones(unit(), { stops: hex, blend: true }), 'up'));
    expect(blended.to('down', AXIS).tone?.color).toBe(blended.tone?.color);
  });

  it('rescales the range a ramp is placed over', () => {
    const over: Tones = { over: [0, 100], stops: [{ from: 0, data: { color: 'blue' } }, { from: 0.5, data: { color: 'red' } }] };
    expect(qty(tag(40, undefined, 'degC'), withTones(decimal(), over)).to('degF', TEMPERATURE).tone?.index).toBe(0);
    expect(qty(tag(60, withTones(decimal(), over), 'degC')).to('degF', TEMPERATURE).tone?.index).toBe(1);
  });
});
