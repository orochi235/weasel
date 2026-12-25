import { describe, it, expect } from 'vitest';
import { clearScriptOverRange, setFlagOverRange, styleHasFlag, unboldOverRange } from './flagRange';
import { styleAtRange } from './rangeStyle';
import type { StyledRun } from '../runs';
import type { TextStyle } from '../textStyle';

const plain: StyledRun[] = [{ text: 'one two three' }];
/** `[0, 4)` is 'one ', `[4, 7)` is 'two', `[7, 13)` is ' three'. */
const TWO: [number, number] = [4, 7];

/** What the reader sees at `offset`, resolving run over node. */
function effective(runs: StyledRun[], style: TextStyle, key: 'underline' | 'strikethrough', offset: number): boolean {
  let pos = 0;
  for (const r of runs) {
    if (offset < pos + r.text.length) return (r[key] ?? false) || (style[key] ?? false);
    pos += r.text.length;
  }
  return false;
}

describe('styleHasFlag', () => {
  it('reads bold off fontWeight and italic off fontStyle', () => {
    expect(styleHasFlag({ fontWeight: 700 }, 'bold')).toBe(true);
    expect(styleHasFlag({ fontWeight: 'bold' }, 'bold')).toBe(true);
    expect(styleHasFlag({ fontWeight: 400 }, 'bold')).toBe(false);
    expect(styleHasFlag({}, 'bold')).toBe(false);
    expect(styleHasFlag({ fontStyle: 'italic' }, 'italic')).toBe(true);
    expect(styleHasFlag({ fontStyle: 'normal' }, 'italic')).toBe(false);
  });

  it('reads the decorations off their own booleans', () => {
    expect(styleHasFlag({ underline: true }, 'underline')).toBe(true);
    expect(styleHasFlag({ underline: false }, 'underline')).toBe(false);
    expect(styleHasFlag({}, 'strikethrough')).toBe(false);
  });
});

describe('setFlagOverRange — the additive paths are unchanged', () => {
  it('turning a flag on writes the run and leaves the style alone', () => {
    const style: TextStyle = {};
    const r = setFlagOverRange(plain, style, ...TWO, 'underline', true);
    expect(r.style).toBe(style);
    expect(styleAtRange(r.runs, ...TWO).underline).toBe(true);
    expect(styleAtRange(r.runs, 0, 4).underline).toBe(false);
  });

  it('turning it off in a node that never set it just deletes the key', () => {
    const on = setFlagOverRange(plain, {}, ...TWO, 'underline', true).runs;
    const r = setFlagOverRange(on, {}, ...TWO, 'underline', false);
    expect(r.runs).toEqual([{ text: 'one two three' }]);
  });
});

describe('setFlagOverRange — un-setting a flag the node sets', () => {
  it('clears the node flag and raises it on the complement', () => {
    const style: TextStyle = { underline: true };
    const r = setFlagOverRange(plain, style, ...TWO, 'underline', false);

    expect(r.style.underline).toBeUndefined();
    expect(r.runs.map((x) => x.text)).toEqual(['one ', 'two', ' three']);
    expect(r.runs[0].underline).toBe(true);
    expect(r.runs[1].underline).toBeUndefined();
    expect(r.runs[2].underline).toBe(true);
  });

  it('leaves the rendered result identical outside the range', () => {
    const style: TextStyle = { underline: true };
    const before = [0, 3, 4, 6, 7, 12].map((i) => effective(plain, style, 'underline', i));
    expect(before).toEqual([true, true, true, true, true, true]);

    const r = setFlagOverRange(plain, style, ...TWO, 'underline', false);
    const after = [0, 3, 4, 6, 7, 12].map((i) => effective(r.runs, r.style, 'underline', i));
    expect(after).toEqual([true, true, false, false, true, true]);
  });

  it('handles a range at the start, where one complement span is empty', () => {
    const r = setFlagOverRange(plain, { underline: true }, 0, 4, 'underline', false);
    expect(r.runs.map((x) => x.text)).toEqual(['one ', 'two three']);
    expect(r.runs[0].underline).toBeUndefined();
    expect(r.runs[1].underline).toBe(true);
  });

  it('handles a range at the end', () => {
    const r = setFlagOverRange(plain, { underline: true }, 7, 13, 'underline', false);
    expect(r.runs.map((x) => x.text)).toEqual(['one two', ' three']);
    expect(r.runs[0].underline).toBe(true);
    expect(r.runs[1].underline).toBeUndefined();
  });

  it('un-setting the whole range clears the flag outright, with no runs left over', () => {
    const r = setFlagOverRange(plain, { underline: true }, 0, 13, 'underline', false);
    expect(r.style.underline).toBeUndefined();
    expect(r.runs).toEqual([{ text: 'one two three' }]);
  });

  it('does the same for strikethrough', () => {
    const r = setFlagOverRange(plain, { strikethrough: true }, ...TWO, 'strikethrough', false);
    expect(r.style.strikethrough).toBeUndefined();
    expect(r.runs[1].strikethrough).toBeUndefined();
    expect(r.runs[0].strikethrough).toBe(true);
  });

  it('sets an italic node\'s range upright with italic: false, leaving the node and the rest alone', () => {
    const style: TextStyle = { fontStyle: 'italic' };
    const upright: StyledRun[] = [{ text: 'one ', italic: false }, { text: 'two three' }];
    const r = setFlagOverRange(upright, style, 8, 13, 'italic', false);
    expect(r.style).toBe(style);
    expect(r.runs).toEqual([
      { text: 'one ', italic: false },
      { text: 'two ' },
      { text: 'three', italic: false },
    ]);
  });

  it('lowers a bold node over the range by writing a regular weight there, leaving the node alone', () => {
    for (const fontWeight of [700, 900, 'bold'] as const) {
      const style: TextStyle = { fontWeight };
      const r = setFlagOverRange(plain, style, ...TWO, 'bold', false);
      expect(r.style).toBe(style);
      expect(r.runs).toEqual([
        { text: 'one ' },
        { text: 'two', fontWeight: 400 },
        { text: ' three' },
      ]);
    }
  });

  it('lowering bold drops a bold flag the range carried', () => {
    const runs: StyledRun[] = [{ text: 'one ' }, { text: 'two', bold: true }, { text: ' three' }];
    const r = setFlagOverRange(runs, { fontWeight: 700 }, ...TWO, 'bold', false);
    expect(r.runs[1]).toEqual({ text: 'two', fontWeight: 400 });
  });

  it('lowering bold keeps a regular weight a run already has', () => {
    const runs: StyledRun[] = [{ text: 'ab', fontWeight: 500 }, { text: 'cd', fontWeight: 700 }];
    expect(setFlagOverRange(runs, {}, 0, 4, 'bold', false).runs).toEqual([
      { text: 'ab', fontWeight: 500 }, { text: 'cd' },
    ]);
    const light: StyledRun[] = [{ text: 'ab', fontWeight: 300, bold: true }, { text: 'cd' }];
    expect(setFlagOverRange(light, { fontWeight: 700 }, 0, 4, 'bold', false).runs).toEqual([
      { text: 'ab', fontWeight: 300 }, { text: 'cd', fontWeight: 400 },
    ]);
  });

  it('preserves other run styling across the rewrite', () => {
    const styled: StyledRun[] = [
      { text: 'one ', fontSize: 20 },
      { text: 'two three', fill: { paint: { kind: 'solid', color: '#f00' } } },
    ];
    const r = setFlagOverRange(styled, { underline: true }, ...TWO, 'underline', false);
    expect(r.runs[0]).toMatchObject({ text: 'one ', fontSize: 20, underline: true });
    expect(r.runs.find((x) => x.text === 'two')).toMatchObject({
      fill: { paint: { kind: 'solid', color: '#f00' } },
    });
    expect(r.runs.find((x) => x.text === 'two')?.underline).toBeUndefined();
  });

  it('is idempotent — un-setting an already-unset span changes nothing', () => {
    const once = setFlagOverRange(plain, { underline: true }, ...TWO, 'underline', false);
    const twice = setFlagOverRange(once.runs, once.style, ...TWO, 'underline', false);
    expect(twice.runs).toEqual(once.runs);
    expect(twice.style).toEqual(once.style);
  });

  it('round-trips: un-set then re-set restores a node-styled equivalent', () => {
    const off = setFlagOverRange(plain, { underline: true }, ...TWO, 'underline', false);
    const back = setFlagOverRange(off.runs, off.style, ...TWO, 'underline', true);
    // Every character is underlined again, now expressed entirely in runs.
    for (const i of [0, 4, 7, 12]) {
      expect(effective(back.runs, back.style, 'underline', i)).toBe(true);
    }
    expect(back.runs).toEqual([{ text: 'one two three', underline: true }]);
  });

  it('treats an empty range as clearing the node flag onto every run', () => {
    const r = setFlagOverRange(plain, { underline: true }, 5, 5, 'underline', false);
    expect(r.style.underline).toBeUndefined();
    expect(r.runs).toEqual([{ text: 'one two three', underline: true }]);
  });
});

describe('clearScriptOverRange', () => {
  it('clears the node script and sets it on the runs outside the range that carry none', () => {
    const runs: StyledRun[] = [{ text: 'one ' }, { text: 'two', script: 'sub' }, { text: ' three' }];
    const r = clearScriptOverRange(runs, { fontSize: 16, script: 'super' }, 8, 13);
    expect(r.style).toEqual({ fontSize: 16 });
    expect(r.runs).toEqual([
      { text: 'one ', script: 'super' }, { text: 'two', script: 'sub' }, { text: ' ', script: 'super' }, { text: 'three' },
    ]);
  });

  it('takes a run script off in a node with none, leaving the node alone', () => {
    const style: TextStyle = { fontSize: 16 };
    const r = clearScriptOverRange([{ text: 'ab', script: 'sub' }], style, 0, 2);
    expect(r.style).toBe(style);
    expect(r.runs).toEqual([{ text: 'ab' }]);
  });
});

describe('unboldOverRange', () => {
  it('keeps the high half’s regular weight across a split emoji in a bold node', () => {
    // 😀 is \uD83D\uDE00, its high half at 300 and its low half at 500: it draws at 300.
    const runs: StyledRun[] = [{ text: 'a\uD83D', fontWeight: 300 }, { text: '\uDE00b', fontWeight: 500 }];
    const out = unboldOverRange(runs, { fontWeight: 700 }, 1, 3);
    expect(out).toEqual([{ text: 'a\uD83D\uDE00', fontWeight: 300 }, { text: 'b', fontWeight: 500 }]);
  });

  it('matches a run-by-run write where no pair is split', () => {
    const runs: StyledRun[] = [
      { text: 'ab', fontWeight: 300 }, { text: 'cd', bold: true }, { text: 'ef' }, { text: 'gh', fontWeight: 800 },
    ];
    expect(unboldOverRange(runs, { fontWeight: 700 }, 1, 7)).toEqual([
      { text: 'ab', fontWeight: 300 },
      { text: 'cdefg', fontWeight: 400 },
      { text: 'h', fontWeight: 800 },
    ]);
  });

  it('lowers thousands of alternating runs in one pass', () => {
    const runs: StyledRun[] = Array.from({ length: 20_000 }, (_, i) =>
      i % 2 === 0 ? { text: 'ab', bold: true } : { text: 'cd', fontWeight: 300 });
    const out = unboldOverRange(runs, {}, 0, 40_000);
    expect(out).toHaveLength(20_000);
    expect(out[0]).toEqual({ text: 'ab' });
    expect(out[1]).toEqual({ text: 'cd', fontWeight: 300 });
  });
});
