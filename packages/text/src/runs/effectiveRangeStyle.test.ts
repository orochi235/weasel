import { describe, expect, it } from 'vitest';
import { MIXED, styleAtRange } from './rangeStyle';
import { runsToPlainText, type StyledRun } from '../runs';
import type { TextStyle } from '../textStyle';
import { effectiveRangeStyle, rangeWeight } from './effectiveRangeStyle';

describe('effectiveRangeStyle', () => {
  it('falls back to the kit defaults when nothing is set', () => {
    const s = effectiveRangeStyle(null, undefined);
    expect(s.fontSize).toBe(16);
    expect(s.fontFamily).toBe('sans-serif');
    expect(s.letterSpacing).toBe(0);
    expect(s.bold).toBe(false);
    expect(s.underline).toBe(false);
  });

  it('shows the node value where the range sets nothing', () => {
    expect(effectiveRangeStyle({}, { fontSize: 24 }).fontSize).toBe(24);
  });

  it('lets a run value override the node value', () => {
    expect(effectiveRangeStyle({ fontSize: 30 }, { fontSize: 24 }).fontSize).toBe(30);
  });

  it('reports the size a relative run renders at', () => {
    expect(effectiveRangeStyle({ fontScale: 0.5 }, { fontSize: 24 }).fontSize).toBe(12);
    expect(effectiveRangeStyle({ fontScale: 0.5 }, { fontSize: { px: 24 } }).fontSize).toEqual({ px: 12 });
    expect(effectiveRangeStyle({ fontScale: 0.5, fontSize: 30 }, { fontSize: 24 }).fontSize).toBe(30);
    expect(effectiveRangeStyle({ fontScale: MIXED }, { fontSize: 24 }).fontSize).toBe(MIXED);
    const sup = effectiveRangeStyle({ script: 'super' }, { fontSize: 24, fontFamily: 'NoSuchFace' }).fontSize;
    expect(sup).toBeCloseTo(24 * 0.583);
  });

  it('reads a scaled run and an unscaled one at the node size as mixed', () => {
    const runs: StyledRun[] = [{ text: 'a', fontScale: 0.5 }, { text: 'b', fontSize: 24 }];
    const range = styleAtRange(runs, 0, 2, { style: { fontSize: 24 } });
    expect(effectiveRangeStyle(range, { fontSize: 24 }).fontSize).toBe(MIXED);
  });

  it("keeps a node's screen-pixel lengths as authored, as a run's", () => {
    const node = { fontSize: { px: 20 }, letterSpacing: { px: 2 } };
    const inherited = effectiveRangeStyle({}, node);
    expect(inherited.fontSize).toEqual({ px: 20 });
    expect(inherited.letterSpacing).toEqual({ px: 2 });
    expect(effectiveRangeStyle({ fontSize: { px: 20 }, letterSpacing: { px: 2 } }, node)).toEqual(inherited);
  });

  it('carries MIXED through for an overriding key', () => {
    expect(effectiveRangeStyle({ fontSize: MIXED }, { fontSize: 24 }).fontSize).toBe(MIXED);
  });

  it('adds a run flag to the node flag', () => {
    expect(effectiveRangeStyle({ bold: true }, {}).bold).toBe(true);
    expect(effectiveRangeStyle({ bold: false }, { fontWeight: 700 }).bold).toBe(true);
    expect(effectiveRangeStyle({ overline: false }, { overline: true }).overline).toBe(true);
  });

  it('reads a node weight as bold from 600 and a keyword weight too', () => {
    expect(effectiveRangeStyle(null, { fontWeight: 600 }).bold).toBe(true);
    expect(effectiveRangeStyle(null, { fontWeight: 500 }).bold).toBe(false);
    expect(effectiveRangeStyle(null, { fontWeight: 'bold' }).bold).toBe(true);
  });

  it('collapses a mixed flag to true when the node sets it', () => {
    // Every run renders bold whether or not the runs agree — `run || node`.
    // Reporting MIXED would describe the data, not the text.
    expect(effectiveRangeStyle({ bold: MIXED }, { fontWeight: 700 }).bold).toBe(true);
    expect(effectiveRangeStyle({ bold: MIXED }, { fontWeight: 400 }).bold).toBe(MIXED);
  });

  it('reports the weight that renders, and reads bold off it', () => {
    const at = (range: Parameters<typeof effectiveRangeStyle>[0], fontWeight?: number) => {
      const s = effectiveRangeStyle(range, fontWeight === undefined ? {} : { fontWeight });
      return [s.fontWeight, s.bold];
    };
    expect(at(null)).toEqual([400, false]);
    expect(at(null, 700)).toEqual([700, true]);
    expect(at({ bold: true })).toEqual([700, true]);
    expect(at({ fontWeight: 300 }, 700)).toEqual([300, false]);
    expect(at({ fontWeight: 800 })).toEqual([800, true]);
    expect(at({ fontWeight: MIXED })).toEqual([MIXED, MIXED]);
    expect(at({ bold: MIXED })).toEqual([MIXED, MIXED]);
    // Bold runs and a heavy node differ in weight but are bold throughout.
    expect(at({ bold: MIXED }, 900)).toEqual([MIXED, true]);
  });

  it('passes the run-only styling straight through', () => {
    const s = effectiveRangeStyle(
      { script: 'super', baselineShift: 0.333, fontScale: 0.583 },
      { fontSize: 24 },
    );
    expect(s.script).toBe('super');
    expect(s.baselineShift).toBe(0.333);
    expect(s.fontScale).toBe(0.583);
  });

  it("reads the node's transform, and lets a run's override it", () => {
    expect(effectiveRangeStyle(null, {}).textTransform).toBe('none');
    expect(effectiveRangeStyle({}, { textTransform: 'uppercase' }).textTransform).toBe('uppercase');
    expect(effectiveRangeStyle({ textTransform: 'none' }, { textTransform: 'uppercase' }).textTransform)
      .toBe('none');
  });

  it("reads the node's variant, and lets a run's override it", () => {
    expect(effectiveRangeStyle(null, {}).fontVariantCaps).toBe('normal');
    expect(effectiveRangeStyle(null, { fontVariantCaps: 'small-caps' }).fontVariantCaps).toBe('small-caps');
    expect(effectiveRangeStyle({ fontVariantCaps: 'normal' }, { fontVariantCaps: 'small-caps' }).fontVariantCaps)
      .toBe('normal');
  });

  it('reports no script where the range sets none', () => {
    expect(effectiveRangeStyle({}, { fontSize: 24 }).script).toBeUndefined();
  });

  it("takes the node's fill from its paint, and omits it for an unfilled node", () => {
    const fill = { paint: { color: '#ff0000ff' } };
    expect(effectiveRangeStyle(null, {}, { fill }).fill).toBe(fill);
    expect('fill' in effectiveRangeStyle(null, {}, { fill: null })).toBe(false);
  });

  it("reads an unfilled range as null over a filled node", () => {
    expect(effectiveRangeStyle({ fill: null }, {}, { fill: { paint: { color: '#ff0000ff' } } }).fill).toBeNull();
  });

  it("lets a run's fill override the node's", () => {
    const fill = { paint: { color: '#00ff00ff' } };
    expect(effectiveRangeStyle({ fill }, {}, { fill: { paint: { color: '#ff0000ff' } } }).fill).toBe(fill);
  });

  it("reports the node's stroke, and a run's own over it", () => {
    const stroke = { color: '#000', width: 2 };
    const own = { color: '#f00', width: 1 };
    expect(effectiveRangeStyle(null, {}, { stroke }).stroke).toBe(stroke);
    expect(effectiveRangeStyle({}, {}, { stroke }).stroke).toBe(stroke);
    expect(effectiveRangeStyle({ stroke: own }, {}, { stroke }).stroke).toBe(own);
    expect('stroke' in effectiveRangeStyle(null, {}, {})).toBe(false);
  });

  it('shows the node\'s own script where the range sets none', () => {
    expect(effectiveRangeStyle({}, { script: 'super' }).script).toBe('super');
    expect(effectiveRangeStyle({ script: 'sub' }, { script: 'super' }).script).toBe('sub');
  });
});

describe('effectiveRangeStyle — an upright run in italic text', () => {
  it('reads the run upright, and the node italic where the range leaves it', () => {
    expect(effectiveRangeStyle({ italic: false }, { fontStyle: 'italic' }).italic).toBe(false);
    expect(effectiveRangeStyle({}, { fontStyle: 'italic' }).italic).toBe(true);
    expect(effectiveRangeStyle({ italic: MIXED }, { fontStyle: 'italic' }).italic).toBe(MIXED);
  });
});

describe('effectiveRangeStyle over styleAtRange given the node', () => {
  const read = (runs: StyledRun[], style: TextStyle) =>
    effectiveRangeStyle(styleAtRange(runs, 0, runsToPlainText(runs).length, { style }), style);

  it('reads italic as on where every run renders italic', () => {
    expect(read([{ text: 'ab' }, { text: 'cd', italic: true }], { fontStyle: 'italic' }).italic).toBe(true);
  });

  it('reads italic as off where every run renders upright', () => {
    expect(read([{ text: 'ab' }, { text: 'cd', italic: false }], {}).italic).toBe(false);
  });

  it('still reads italic as mixed where a run is set upright under an italic node', () => {
    expect(read([{ text: 'ab' }, { text: 'cd', italic: false }], { fontStyle: 'italic' }).italic).toBe(MIXED);
  });

  it('reads an override equal to the node value as that value', () => {
    const s = read([{ text: 'ab' }, { text: 'cd', fontFamily: 'Inter', fontSize: 24 }], { fontFamily: 'Inter', fontSize: 24 });
    expect(s.fontFamily).toBe('Inter');
    expect(s.fontSize).toBe(24);
  });

  it('reads an override equal to the default as that value when the node sets none', () => {
    expect(read([{ text: 'ab' }, { text: 'cd', fontSize: 16 }], {}).fontSize).toBe(16);
  });

  it('reads a run weight equal to the node weight as that weight', () => {
    const s = read([{ text: 'ab' }, { text: 'cd', fontWeight: 700 }], { fontWeight: 700 });
    expect(s.fontWeight).toBe(700);
    expect(s.bold).toBe(true);
  });

  it('still reads a differing override as mixed', () => {
    expect(read([{ text: 'ab' }, { text: 'cd', fontFamily: 'Mono' }], { fontFamily: 'Inter' }).fontFamily).toBe(MIXED);
  });
});

describe('rangeWeight given the runs', () => {
  const runs: StyledRun[] = [{ text: 'a', fontWeight: 600 }, { text: 'b', fontWeight: 700 }, { text: 'c', fontWeight: 500 }];

  it('reads differing weights as bold when every one is bold', () => {
    const range = styleAtRange(runs, 0, 2, { style: {} });
    expect(rangeWeight(range, {}, { runs, start: 0, end: 2 })).toEqual({ fontWeight: MIXED, bold: true });
    expect(effectiveRangeStyle(range, {}, undefined, { runs, start: 0, end: 2 }).bold).toBe(true);
  });

  it('reads them as mixed when one is not bold', () => {
    const range = styleAtRange(runs, 1, 3, { style: {} });
    expect(rangeWeight(range, {}, { runs, start: 1, end: 3 })).toEqual({ fontWeight: MIXED, bold: MIXED });
  });

  it('counts a bold flag as 700', () => {
    const flagged: StyledRun[] = [{ text: 'a', fontWeight: 600 }, { text: 'b', bold: true }];
    const range = styleAtRange(flagged, 0, 2, { style: {} });
    expect(rangeWeight(range, {}, { runs: flagged, start: 0, end: 2 }).bold).toBe(true);
  });
});

describe('effectiveRangeStyle given the runs resolves each run before comparing', () => {
  const whole = (runs: StyledRun[]) => ({ runs, start: 0, end: runsToPlainText(runs).length });
  const shown = (runs: StyledRun[], style: TextStyle) =>
    effectiveRangeStyle(styleAtRange(runs, 0, runsToPlainText(runs).length), style, undefined, whole(runs));

  it('reads two regular weights as mixed weight but not bold', () => {
    const runs: StyledRun[] = [{ text: 'a', fontWeight: 300 }, { text: 'b', fontWeight: 400 }];
    expect(rangeWeight(styleAtRange(runs, 0, 2), {}, whole(runs))).toEqual({ fontWeight: MIXED, bold: false });
    expect(shown(runs, {})).toMatchObject({ fontWeight: MIXED, bold: false });
  });

  it('still reads 300 beside 700 as mixed bold', () => {
    const runs: StyledRun[] = [{ text: 'a', fontWeight: 300 }, { text: 'b', fontWeight: 700 }];
    expect(shown(runs, {})).toMatchObject({ fontWeight: MIXED, bold: MIXED });
  });

  it('reads a bold flag and a 700 weight as 700 throughout', () => {
    const runs: StyledRun[] = [{ text: 'a', bold: true }, { text: 'b', fontWeight: 700 }];
    expect(rangeWeight(styleAtRange(runs, 0, 2), { fontWeight: 400 }, whole(runs))).toEqual({ fontWeight: 700, bold: true });
    expect(shown(runs, { fontWeight: 400 })).toMatchObject({ fontWeight: 700, bold: true });
  });

  it('reads a redundant scale of one beside no scale as the node size', () => {
    const runs: StyledRun[] = [{ text: 'a', fontScale: 1 }, { text: 'b' }];
    expect(shown(runs, { fontSize: 20 }).fontSize).toBe(20);
  });

  it('reads a superscript size as one size across weights that share its scale', () => {
    const runs: StyledRun[] = [{ text: 'a', fontWeight: 400 }, { text: 'b', fontWeight: 700 }];
    const size = shown(runs, { fontSize: 20, script: 'super' }).fontSize;
    expect(size).not.toBe(MIXED);
    expect(size).toBe(shown([{ text: 'a' }], { fontSize: 20, script: 'super' }).fontSize);
  });

  it('reads a family set to the node value as that family', () => {
    const runs: StyledRun[] = [{ text: 'a', fontFamily: 'Inter' }, { text: 'b' }];
    expect(shown(runs, { fontFamily: 'Inter' }).fontFamily).toBe('Inter');
  });

  it('keeps reading the aggregate without runs', () => {
    const runs: StyledRun[] = [{ text: 'a', fontWeight: 300 }, { text: 'b', fontWeight: 400 }];
    expect(rangeWeight(styleAtRange(runs, 0, 2), {})).toEqual({ fontWeight: MIXED, bold: MIXED });
  });
});

describe('a surrogate pair split across runs reads as the high half styles it', () => {
  // 😀 is \uD83D\uDE00: bold on the high half, regular on the low.
  const split: StyledRun[] = [{ text: 'x\uD83D', bold: true }, { text: '\uDE00y' }];

  it('reads the whole emoji bold', () => {
    expect(styleAtRange(split, 1, 3).bold).toBe(true);
  });

  it('reads the low unit alone bold', () => {
    expect(styleAtRange(split, 2, 3).bold).toBe(true);
  });

  it('reads the effective weight over the pair as the high half draws it', () => {
    const range = { runs: split, start: 1, end: 3 };
    expect(rangeWeight(styleAtRange(split, 1, 3), {}, range)).toEqual({ fontWeight: 700, bold: true });
  });
});
