import { describe, it, expect } from 'vitest';
import { styleAtRange, applyStyleToRange, hasStyledRun, patchRangeStyle, MIXED } from './rangeStyle';
import type { StyledRun } from '../runs';

const runs: StyledRun[] = [
  { text: 'Hello ' },
  { text: 'brave', bold: true },
  { text: ' world' },
];

describe('an unfilled range', () => {
  const red = { paint: { kind: 'solid' as const, color: '#f00' } };
  const mixedRuns: StyledRun[] = [{ text: 'ab', fill: null }, { text: 'cd', fill: red }, { text: 'ef' }];

  it('reads as null, apart from a color and from inheriting', () => {
    expect(styleAtRange(mixedRuns, 0, 2).fill).toBeNull();
    expect(styleAtRange(mixedRuns, 0, 4).fill).toBe(MIXED);
    expect(styleAtRange(mixedRuns, 0, 2)).not.toEqual(styleAtRange(mixedRuns, 4, 6));
    expect(styleAtRange(mixedRuns, 1, 6).fill).toBe(MIXED);
  });

  it('is written by a null patch, over the range alone', () => {
    const out = applyStyleToRange([{ text: 'abcd', fill: red }], 1, 3, { fill: null });
    expect(out).toEqual([{ text: 'a', fill: red }, { text: 'bc', fill: null }, { text: 'd', fill: red }]);
  });

  it('is refilled by a color and cleared back to inheriting by undefined', () => {
    expect(applyStyleToRange([{ text: 'ab', fill: null }], 0, 2, { fill: red })).toEqual([{ text: 'ab', fill: red }]);
    expect(applyStyleToRange([{ text: 'ab', fill: null }], 0, 2, { fill: undefined })).toEqual([{ text: 'ab' }]);
  });

  it('keeps apart from its inheriting neighbor, and counts as styling', () => {
    expect(applyStyleToRange([{ text: 'a', fill: null }, { text: 'b' }], 0, 0, {})).toHaveLength(2);
    expect(hasStyledRun([{ text: 'a', fill: null }])).toBe(true);
  });

  it('reads as one with text inheriting an unfilled node', () => {
    expect(styleAtRange([{ text: 'a' }, { text: 'b', fill: null }], 0, 2, { paint: {} }).fill).toBeNull();
    expect(styleAtRange([{ text: 'a' }, { text: 'b', fill: null }], 0, 2, { paint: { fill: red } }).fill).toBe(MIXED);
  });

  it('reads a paintless fill record as no fill, the run\'s own or the node\'s, in every pairing with null', () => {
    const empty = {} as NonNullable<StyledRun['fill']>;
    const cases: [StyledRun[], { paint?: { fill?: typeof empty | null } }][] = [
      [[{ text: 'a' }, { text: 'b', fill: null }], { paint: { fill: empty } }],
      [[{ text: 'a', fill: empty }, { text: 'b', fill: null }], { paint: { fill: red } }],
      [[{ text: 'a', fill: empty }, { text: 'b' }], { paint: {} }],
      [[{ text: 'a', fill: empty }, { text: 'b' }], { paint: { fill: null } }],
      [[{ text: 'a', fill: empty }, { text: 'b' }], { paint: { fill: empty } }],
      [[{ text: 'a' }, { text: 'b', fill: null }], { paint: { fill: null } }],
    ];
    for (const [pair, node] of cases) expect(styleAtRange(pair, 0, 2, node).fill).toBeNull();
    expect(styleAtRange([{ text: 'a', fill: empty }, { text: 'b' }], 0, 2, { paint: { fill: red } }).fill).toBe(MIXED);
  });

  it('reads a stroke that draws nothing as no stroke, the run\'s own or the node\'s', () => {
    const inkless = { width: 2 } as NonNullable<StyledRun['stroke']>;
    expect(styleAtRange([{ text: 'a', stroke: inkless }, { text: 'b' }], 0, 2, { paint: {} }).stroke).toBeUndefined();
    expect(styleAtRange([{ text: 'a' }, { text: 'b', stroke: inkless }], 0, 2, { paint: { stroke: inkless } }).stroke)
      .toBeUndefined();
  });

  it('survives an armed patch laid over a range style', () => {
    expect(patchRangeStyle({ fill: red }, { fill: null }).fill).toBeNull();
  });
});

describe('styleAtRange', () => {
  it('reports a concrete value when the whole range agrees', () => {
    expect(styleAtRange(runs, 6, 11).bold).toBe(true);
  });

  it('reports MIXED when the range straddles a boundary', () => {
    expect(styleAtRange(runs, 0, 11).bold).toBe(MIXED);
  });

  it('treats an absent flag as false, not undefined', () => {
    expect(styleAtRange(runs, 0, 5).bold).toBe(false);
  });

  it('returns an empty style for a collapsed range', () => {
    expect(styleAtRange(runs, 3, 3)).toEqual({});
  });

  it('returns an empty style for an inverted range', () => {
    expect(styleAtRange(runs, 9, 2)).toEqual({});
  });

  it('returns an empty style for empty runs', () => {
    expect(styleAtRange([], 0, 10)).toEqual({});
  });

  it('omits a non-boolean key no run in range sets', () => {
    const style = styleAtRange(runs, 0, 5);
    expect('fontSize' in style).toBe(false);
    expect(style.fontSize).toBeUndefined();
  });

  it('reports MIXED when one run sets a value and another leaves it inherited', () => {
    const mixed: StyledRun[] = [{ text: 'ab', fontSize: 24 }, { text: 'cd' }];
    expect(styleAtRange(mixed, 0, 4).fontSize).toBe(MIXED);
  });

  it('reads a range that covers exactly one whole run', () => {
    expect(styleAtRange(runs, 6, 11)).toEqual({
      bold: true,
      underline: false,
      strikethrough: false,
      overline: false,
    });
  });

  it('clamps a range that overruns the text length', () => {
    expect(styleAtRange(runs, 6, 999).bold).toBe(MIXED);
    expect(styleAtRange(runs, 11, 999).bold).toBe(false);
  });

  it('clamps a negative start', () => {
    expect(styleAtRange(runs, -5, 5).bold).toBe(false);
  });

  it('ignores zero-length runs', () => {
    const withEmpty: StyledRun[] = [
      { text: 'ab' },
      { text: '', bold: true },
      { text: 'cd' },
    ];
    expect(styleAtRange(withEmpty, 0, 4).bold).toBe(false);
  });

  it('compares fill structurally, not by reference', () => {
    const same: StyledRun[] = [
      { text: 'ab', fill: { paint: { color: '#f00' } } },
      { text: 'cd', fill: { paint: { color: '#f00' } } },
    ];
    expect(same[0].fill).not.toBe(same[1].fill);
    expect(styleAtRange(same, 0, 4).fill).toEqual({ paint: { color: '#f00' } });

    const differing: StyledRun[] = [
      { text: 'ab', fill: { paint: { color: '#f00' } } },
      { text: 'cd', fill: { paint: { color: '#0f0' } } },
    ];
    expect(styleAtRange(differing, 0, 4).fill).toBe(MIXED);
  });

  it('does not call two different class instances equal', () => {
    const at = (ms: number) => new Date(ms) as unknown as StyledRun['fill'];
    const differing: StyledRun[] = [
      { text: 'ab', fill: at(0) },
      { text: 'cd', fill: at(1) },
    ];
    expect(styleAtRange(differing, 0, 4).fill).toBe(MIXED);
  });

  it('reads two equal screen-pixel lengths as one value, not as mixed', () => {
    // As a document parsed from JSON holds them: equal, never the same object.
    const px: StyledRun[] = [
      { text: 'ab', fontSize: { px: 12 }, letterSpacing: { px: 1 } },
      { text: 'cd', fontSize: { px: 12 }, letterSpacing: { px: 1 } },
    ];
    const style = styleAtRange(px, 0, 4);
    expect(style.fontSize).toEqual({ px: 12 });
    expect(style.letterSpacing).toEqual({ px: 1 });
    expect(applyStyleToRange(px, 0, 0, {})).toEqual([
      { text: 'abcd', fontSize: { px: 12 }, letterSpacing: { px: 1 } },
    ]);
  });

  it('reports the newer flags alongside bold/italic', () => {
    const decorated: StyledRun[] = [
      { text: 'ab', underline: true, letterSpacing: 2 },
      { text: 'cd', underline: true, letterSpacing: 2 },
    ];
    const style = styleAtRange(decorated, 0, 4);
    expect(style.underline).toBe(true);
    expect(style.strikethrough).toBe(false);
    expect(style.letterSpacing).toBe(2);
  });
});

describe('applyStyleToRange', () => {
  it('splits runs at the range boundaries', () => {
    const out = applyStyleToRange(runs, 0, 5, { underline: true });
    expect(out.map((r) => r.text)).toEqual(['Hello', ' ', 'brave', ' world']);
    expect(out[0].underline).toBe(true);
    expect(out[1].underline).toBeUndefined();
  });

  it('coalesces adjacent runs that end up identical', () => {
    const out = applyStyleToRange([{ text: 'ab' }, { text: 'cd', bold: true }], 2, 4, { bold: false });
    expect(out).toEqual([{ text: 'abcd' }]);
  });

  it('round-trips: what it sets is what styleAtRange reads back', () => {
    const out = applyStyleToRange(runs, 2, 9, { fontSize: 24 });
    expect(styleAtRange(out, 2, 9).fontSize).toBe(24);
  });

  it('is a no-op for a collapsed range', () => {
    expect(applyStyleToRange(runs, 4, 4, { bold: true })).toEqual(runs);
  });

  it('is a no-op for an inverted range', () => {
    expect(applyStyleToRange(runs, 9, 2, { bold: true })).toEqual(runs);
  });

  it('clamps a range that overruns the text length', () => {
    const out = applyStyleToRange(runs, 6, 999, { italic: true });
    expect(out.at(-1)?.italic).toBe(true);
  });

  it('normalizes an empty range too, rather than copying the runs verbatim', () => {
    const messy: StyledRun[] = [{ text: 'ab' }, { text: '' }, { text: 'cd' }];
    expect(applyStyleToRange(messy, 1, 1, {})).toEqual([{ text: 'abcd' }]);
  });

  it('clamps a negative start', () => {
    const out = applyStyleToRange(runs, -5, 5, { underline: true });
    expect(out[0]).toEqual({ text: 'Hello', underline: true });
  });

  it('does not mutate the input runs', () => {
    const input: StyledRun[] = [{ text: 'ab' }, { text: 'cd', bold: true }];
    const snapshot = structuredClone(input);
    applyStyleToRange(input, 0, 4, { italic: true });
    expect(input).toEqual(snapshot);
  });

  it('deletes a key set to false rather than storing it', () => {
    const out = applyStyleToRange([{ text: 'ab', bold: true }], 0, 2, { bold: false });
    expect(out).toEqual([{ text: 'ab' }]);
    expect('bold' in out[0]).toBe(false);
  });

  it('deletes a key set to undefined', () => {
    const out = applyStyleToRange([{ text: 'ab', fontSize: 24 }], 0, 2, { fontSize: undefined });
    expect(out).toEqual([{ text: 'ab' }]);
    expect('fontSize' in out[0]).toBe(false);
  });

  it('stores a numeric zero rather than treating it as a deletion', () => {
    const out = applyStyleToRange([{ text: 'ab' }], 0, 2, { letterSpacing: 0 });
    expect(out).toEqual([{ text: 'ab', letterSpacing: 0 }]);
  });

  it('leaves the runs structurally unchanged when the patch matches what is there', () => {
    const out = applyStyleToRange(runs, 6, 11, { bold: true });
    expect(out).toEqual(runs);
  });

  it('applies to a range covering exactly one whole run without splitting it', () => {
    const out = applyStyleToRange(runs, 6, 11, { fontSize: 18 });
    expect(out.map((r) => r.text)).toEqual(['Hello ', 'brave', ' world']);
    expect(out[1]).toEqual({ text: 'brave', bold: true, fontSize: 18 });
  });

  it('ignores a `text` key in the patch', () => {
    const patch = { text: 'nope', bold: true } as Partial<StyledRun>;
    const out = applyStyleToRange(runs, 0, 6, patch);
    expect(out.map((r) => r.text).join('')).toBe('Hello brave world');
  });

  it('applies an untouched key to nothing and only coalesces', () => {
    const out = applyStyleToRange([{ text: 'ab' }, { text: 'cd' }], 0, 4, {});
    expect(out).toEqual([{ text: 'abcd' }]);
  });

  it('drops zero-length runs from the output', () => {
    const withEmpty: StyledRun[] = [{ text: 'ab' }, { text: '' }, { text: 'cd', bold: true }];
    const out = applyStyleToRange(withEmpty, 0, 2, { italic: true });
    expect(out).toEqual([
      { text: 'ab', italic: true },
      { text: 'cd', bold: true },
    ]);
  });

  it('coalesces neighbors whose fill is equal but not identical', () => {
    const out = applyStyleToRange(
      [
        { text: 'ab', fill: { paint: { color: '#f00' } } },
        { text: 'cd', fill: { paint: { color: '#f00' } }, bold: true },
      ],
      2,
      4,
      { bold: false },
    );
    expect(out).toEqual([{ text: 'abcd', fill: { paint: { color: '#f00' } } }]);
  });

  it('does not coalesce neighbors whose fill differs', () => {
    const out = applyStyleToRange(
      [
        { text: 'ab', fill: { paint: { color: '#f00' } } },
        { text: 'cd', fill: { paint: { color: '#0f0' } } },
      ],
      0,
      4,
      { bold: true },
    );
    expect(out).toHaveLength(2);
  });

  it('coalesces gradient fills structurally', () => {
    const grad = (): StyledRun['fill'] => ({
      paint: {
        kind: 'linear-gradient',
        from: { x: 0, y: 0 },
        to: { x: 1, y: 1 },
        stops: [
          { offset: 0, color: '#000' },
          { offset: 1, color: '#fff' },
        ],
      },
    });
    const out = applyStyleToRange(
      [{ text: 'ab', fill: grad() }, { text: 'cd', fill: grad(), bold: true }],
      2,
      4,
      { bold: false },
    );
    expect(out).toHaveLength(1);
    expect(out[0].text).toBe('abcd');
  });

  it('splits a single run into three pieces for an interior range', () => {
    const out = applyStyleToRange([{ text: 'abcdef' }], 2, 4, { bold: true });
    expect(out).toEqual([
      { text: 'ab' },
      { text: 'cd', bold: true },
      { text: 'ef' },
    ]);
  });
});

describe('hasStyledRun', () => {
  it('is false for runs that are nothing but text', () => {
    expect(hasStyledRun([{ text: 'plain' }])).toBe(false);
    expect(hasStyledRun([{ text: 'two' }, { text: ' runs' }])).toBe(false);
  });

  it('is false for no runs at all', () => {
    expect(hasStyledRun([])).toBe(false);
  });

  it('is true when any run sets a flag', () => {
    expect(hasStyledRun([{ text: 'a' }, { text: 'b', bold: true }])).toBe(true);
    expect(hasStyledRun([{ text: 'a', italic: true }])).toBe(true);
    expect(hasStyledRun([{ text: 'a', underline: true }])).toBe(true);
    expect(hasStyledRun([{ text: 'a', strikethrough: true }])).toBe(true);
  });

  it('is true when any run sets a non-flag key', () => {
    expect(hasStyledRun([{ text: 'a', fontSize: 24 }])).toBe(true);
    expect(hasStyledRun([{ text: 'a', fontFamily: 'serif' }])).toBe(true);
    expect(hasStyledRun([{ text: 'a', fill: { paint: { kind: 'solid', color: '#f00' } } }])).toBe(true);
  });

  it('counts letterSpacing: 0, which cancels node-level tracking', () => {
    expect(hasStyledRun([{ text: 'a', letterSpacing: 0 }])).toBe(true);
  });

  it('reads an explicit false flag as no styling — a run cannot un-set one', () => {
    expect(hasStyledRun([{ text: 'a', bold: false, underline: false }])).toBe(false);
  });
});

describe('textTransform over a range', () => {
  it('splits the run and keeps the transform to the range', () => {
    expect(applyStyleToRange([{ text: 'abc' }], 1, 2, { textTransform: 'uppercase' })).toEqual([
      { text: 'a' }, { text: 'b', textTransform: 'uppercase' }, { text: 'c' },
    ]);
  });

  it('keeps runs that differ only in transform apart, and reports MIXED across them', () => {
    const out = applyStyleToRange([{ text: 'ab', textTransform: 'lowercase' }], 1, 2, { textTransform: 'none' });
    expect(out).toEqual([{ text: 'a', textTransform: 'lowercase' }, { text: 'b', textTransform: 'none' }]);
    expect(styleAtRange(out, 0, 2).textTransform).toBe(MIXED);
    expect(hasStyledRun([{ text: 'a', textTransform: 'capitalize' }])).toBe(true);
  });
});

describe('fontWeight and bold', () => {
  it('reads and writes a numeric weight like any other override', () => {
    const out = applyStyleToRange([{ text: 'ab' }], 0, 1, { fontWeight: 300 });
    expect(out).toEqual([{ text: 'a', fontWeight: 300 }, { text: 'b' }]);
    expect(styleAtRange(out, 0, 1).fontWeight).toBe(300);
    expect(styleAtRange(out, 0, 2).fontWeight).toBe(MIXED);
    expect(hasStyledRun(out)).toBe(true);
  });

  it('a weight write drops the bold preset it supersedes', () => {
    expect(applyStyleToRange([{ text: 'a', bold: true }], 0, 1, { fontWeight: 300 }))
      .toEqual([{ text: 'a', fontWeight: 300 }]);
  });

  it('a bold write drops the weight, so the preset is what shows', () => {
    expect(applyStyleToRange([{ text: 'a', fontWeight: 300 }], 0, 1, { bold: true }))
      .toEqual([{ text: 'a', bold: true }]);
    expect(applyStyleToRange([{ text: 'a', fontWeight: 800 }], 0, 1, { bold: false }))
      .toEqual([{ text: 'a' }]);
  });

  it('patchRangeStyle lays a patch over a range as a write would', () => {
    expect(patchRangeStyle({ fontWeight: 300, italic: true }, { bold: true }))
      .toEqual({ bold: true, italic: true });
    expect(patchRangeStyle({ bold: MIXED }, { fontWeight: 500 })).toEqual({ fontWeight: 500 });
    expect(patchRangeStyle({ fontSize: 12 }, { fontSize: undefined })).toEqual({});
  });

  it('clearing a weight drops the bold preset it shadowed, so the node weight shows', () => {
    expect(applyStyleToRange([{ text: 'a', fontWeight: 400, bold: true }], 0, 1, { fontWeight: undefined }))
      .toEqual([{ text: 'a' }]);
    expect(patchRangeStyle({ fontWeight: 400, bold: true }, { fontWeight: undefined })).toEqual({});
  });

  it('clearing a size drops the scale it hid, and clearing a scale leaves the size', () => {
    expect(applyStyleToRange([{ text: 'a', fontSize: 18, fontScale: 0.5 }], 0, 1, { fontSize: undefined }))
      .toEqual([{ text: 'a' }]);
    expect(patchRangeStyle({ fontSize: 18, fontScale: 0.5 }, { fontScale: undefined })).toEqual({ fontSize: 18 });
  });

  it('a patch naming both keys writes both as given', () => {
    expect(applyStyleToRange([{ text: 'a', bold: true }], 0, 1, { bold: false, fontWeight: 400 }))
      .toEqual([{ text: 'a', fontWeight: 400 }]);
    expect(applyStyleToRange([{ text: 'a' }], 0, 1, { bold: true, fontWeight: 400 }))
      .toEqual([{ text: 'a', bold: true, fontWeight: 400 }]);
  });
});

describe('fontSize and fontScale', () => {
  it('a scale write drops the absolute size that would hide it, and a size write drops the scale', () => {
    expect(applyStyleToRange([{ text: 'a', fontSize: 18 }], 0, 1, { fontScale: 0.5 }))
      .toEqual([{ text: 'a', fontScale: 0.5 }]);
    expect(applyStyleToRange([{ text: 'a', fontScale: 0.5 }], 0, 1, { fontSize: 18 }))
      .toEqual([{ text: 'a', fontSize: 18 }]);
  });

  it('taking one off leaves the other, and naming both writes both', () => {
    expect(applyStyleToRange([{ text: 'a', fontSize: 18, fontScale: 0.5 }], 0, 1, { fontScale: undefined }))
      .toEqual([{ text: 'a', fontSize: 18 }]);
    expect(applyStyleToRange([{ text: 'a' }], 0, 1, { fontSize: 18, fontScale: 0.5 }))
      .toEqual([{ text: 'a', fontSize: 18, fontScale: 0.5 }]);
    expect(patchRangeStyle({ fontSize: MIXED, italic: true }, { fontScale: 2 })).toEqual({ fontScale: 2, italic: true });
  });
});

describe('fontVariantCaps over a range', () => {
  it('splits the run, keeps runs that differ only in variant apart, and reports MIXED across them', () => {
    const out = applyStyleToRange([{ text: 'abc' }], 1, 2, { fontVariantCaps: 'small-caps' });
    expect(out).toEqual([{ text: 'a' }, { text: 'b', fontVariantCaps: 'small-caps' }, { text: 'c' }]);
    expect(styleAtRange(out, 0, 2).fontVariantCaps).toBe(MIXED);
    expect(hasStyledRun([{ text: 'a', fontVariantCaps: 'small-caps' }])).toBe(true);
  });
});

describe('an upright italic: false', () => {
  const upright: StyledRun[] = [{ text: 'ab', italic: false }, { text: 'cd' }];

  it('is written, and kept apart from a run that inherits', () => {
    expect(applyStyleToRange([{ text: 'abcd' }], 0, 2, { italic: false })).toEqual(upright);
  });

  it('reads as itself, and as MIXED beside a run that inherits', () => {
    expect(styleAtRange(upright, 0, 2).italic).toBe(false);
    expect(styleAtRange(upright, 2, 4).italic).toBeUndefined();
    expect(styleAtRange(upright, 0, 4).italic).toBe(MIXED);
  });

  it('counts as styling of its own', () => {
    expect(hasStyledRun(upright)).toBe(true);
  });
});
