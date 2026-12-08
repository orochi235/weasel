import { describe, expect, it } from 'vitest';
import { markPlacesOf, markTimeText, spanShare, spanPercent, spanFraction, toPercent, windowScale } from './timeScale';

describe('windowScale', () => {
  it('puts every time at the track\'s start in an empty window, as spanFraction does', () => {
    const s = windowScale({ from: 0, to: 0 }, 500);
    expect(s.position(0)).toBe(spanFraction({ from: 0, to: 0 }, 0) * 500);
  });

  it('maps the window ends to the track ends', () => {
    const s = windowScale({ from: 0, to: 1000 }, 500);
    expect(s.position(0)).toBe(0);
    expect(s.position(1000)).toBe(500);
    expect(s.position(500)).toBe(250);
  });

  it('maps px back to ms', () => {
    const s = windowScale({ from: 0, to: 1000 }, 500);
    expect(s.invert(250)).toBe(500);
    expect(s.invert(0)).toBe(0);
  });

  it('round-trips through a panned window', () => {
    const s = windowScale({ from: 400, to: 900 }, 250);
    expect(s.invert(s.position(650))).toBeCloseTo(650, 9);
  });

  it('survives a zero-width track without dividing by zero', () => {
    const s = windowScale({ from: 0, to: 1000 }, 0);
    expect(Number.isFinite(s.invert(0))).toBe(true);
  });

  it('survives a zero-length window', () => {
    const s = windowScale({ from: 500, to: 500 }, 200);
    expect(Number.isFinite(s.position(500))).toBe(true);
  });
});

describe('spaced ticks across a window', () => {
  it('returns ticks inside the window, ascending', () => {
    const ticks = windowScale({ from: 0, to: 1000 }, 500).spacedTicks({ minSpacing: 50 }).values;
    expect(ticks.length).toBeGreaterThan(1);
    expect(ticks[0]).toBeGreaterThanOrEqual(0);
    expect(ticks[ticks.length - 1]).toBeLessThanOrEqual(1000);
    for (let i = 1; i < ticks.length; i++) expect(ticks[i]).toBeGreaterThan(ticks[i - 1]);
  });

  it('honours the minimum pixel spacing', () => {
    const w = { from: 0, to: 1000 };
    const ticks = windowScale(w, 200).spacedTicks({ minSpacing: 50 }).values;
    const s = windowScale(w, 200);
    for (let i = 1; i < ticks.length; i++) {
      expect(s.position(ticks[i]) - s.position(ticks[i - 1])).toBeGreaterThanOrEqual(50 - 1e-9);
    }
  });

  it('uses round numbers, not arbitrary divisions', () => {
    const ticks = windowScale({ from: 0, to: 1000 }, 500).spacedTicks({ minSpacing: 90 }).values;
    for (const t of ticks) expect(t % 100).toBeCloseTo(0, 9);
  });

  it('lands exactly on multiples of a fractional step', () => {
    const { values, step, decimals } = windowScale({ from: 0, to: 1 }, 640).spacedTicks({ minSpacing: 64 });
    expect(step).toBeCloseTo(0.1, 12);
    expect(decimals).toBe(1);
    expect(values).toContain(0.3);
    expect(values).toContain(0.7);
  });

  it('returns no ticks for a zero-width track', () => {
    expect(windowScale({ from: 0, to: 1000 }, 0).spacedTicks({ minSpacing: 50 }).values).toEqual([]);
  });
});

describe('width-free positioning', () => {
  const win = { from: 200, to: 1200 };

  it('places a time at its fraction of the window', () => {
    expect(spanFraction(win, 700)).toBeCloseTo(0.5, 9);
    expect(toPercent(win, 700)).toBe('50%');
  });

  it('runs negative before the window and past 1 after it', () => {
    expect(spanFraction(win, 100)).toBeCloseTo(-0.1, 9);
    expect(spanFraction(win, 1700)).toBeCloseTo(1.5, 9);
  });

  it('measures a duration without subtracting the window origin', () => {
    expect(spanShare(win, 250)).toBeCloseTo(0.25, 9);
    expect(spanPercent(win, 250)).toBe('25%');
  });

  it('collapses to zero rather than dividing by a zero span', () => {
    const degenerate = { from: 5, to: 5 };
    expect(spanFraction(degenerate, 5)).toBe(0);
    expect(spanFraction(degenerate, 99)).toBe(0);
    expect(spanShare(degenerate, 99)).toBe(0);
    expect(toPercent(degenerate, 99)).toBe('0%');
  });

  it('agrees with windowScale once a width is known', () => {
    const scale = windowScale(win, 400);
    for (const ms of [200, 450, 700, 1200]) {
      expect(spanFraction(win, ms) * 400).toBeCloseTo(scale.position(ms), 9);
    }
  });
});

describe('markTimeText', () => {
  it('writes a time as the ruler does, in the locale', () => {
    expect(markTimeText(500, 'en-US')).toBe('500ms');
    expect(markTimeText(1500, 'en-US')).toBe('1.50s');
    expect(markTimeText(1500, 'de-DE')).toBe('1,50s');
    expect(markTimeText(2000, 'de-DE')).toBe('2s');
    expect(markTimeText(1234.4, 'en-US')).toBe('1.234s');
  });

  it('writes the decimals of a ms it is asked for, and no trailing zero past the whole ms', () => {
    expect(markTimeText(1000.1, 'en-US', 3)).toBe('1.0001s');
    expect(markTimeText(1000.4, 'en-US', 3)).toBe('1.0004s');
    expect(markTimeText(1000, 'en-US', 3)).toBe('1s');
    expect(markTimeText(250.25, 'en-US', 1)).toBe('250.3ms');
    expect(markTimeText(1500, 'en-US', 3)).toBe('1.50s');
  });
});

describe('markPlacesOf', () => {
  it('asks for a decimal of a ms per tenfold zoom past a second, up to three', () => {
    expect(markPlacesOf({ from: 0, to: 10_000 })).toBe(0);
    expect(markPlacesOf({ from: 0, to: 1000 })).toBe(0);
    expect(markPlacesOf({ from: 0, to: 100 })).toBe(1);
    expect(markPlacesOf({ from: 1000, to: 1001 })).toBe(3);
    expect(markPlacesOf({ from: 0, to: 0 })).toBe(3);
    expect(markPlacesOf({ from: 0, to: Infinity })).toBe(0);
  });
});
