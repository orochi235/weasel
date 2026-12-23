import { describe, it, expect } from 'vitest';
import {
  toRuns, runsToPlainText, runsToMarkdown, markdownToRuns,
  MARKDOWN_RUN_GRAMMAR, type StyledRun, type RunGrammar,
} from './runs';

describe('toRuns', () => {
  it('wraps a string into a single run', () => {
    expect(toRuns('hello')).toEqual([{ text: 'hello' }]);
  });

  it('preserves newlines in the string form', () => {
    expect(toRuns('a\nb')).toEqual([{ text: 'a\nb' }]);
  });

  it('returns an empty array for an empty string', () => {
    expect(toRuns('')).toEqual([]);
  });

  it('passes an existing StyledRun[] through unchanged', () => {
    const runs: StyledRun[] = [
      { text: 'a' },
      { text: 'b', bold: true },
      { text: 'c', italic: true, fontSize: 20 },
    ];
    expect(toRuns(runs)).toEqual(runs);
  });

  it('throws when a run lacks a string text field', () => {
    expect(() => toRuns([{ text: 42 } as unknown as StyledRun])).toThrow(/text/);
  });
});

describe('runsToPlainText', () => {
  it('concatenates run text fields', () => {
    expect(runsToPlainText([{ text: 'a' }, { text: 'b', bold: true }])).toBe('ab');
  });

  it('returns empty string for empty array', () => {
    expect(runsToPlainText([])).toBe('');
  });

  it('preserves embedded newlines', () => {
    expect(runsToPlainText([{ text: 'a\n', bold: true }, { text: 'b' }])).toBe('a\nb');
  });
});

describe('runsToMarkdown', () => {
  it('returns plain text unchanged when no run is styled', () => {
    expect(runsToMarkdown([{ text: 'hello world' }])).toBe('hello world');
  });

  it('wraps a bold run in **', () => {
    expect(runsToMarkdown([{ text: 'bold', bold: true }])).toBe('**bold**');
  });

  it('wraps an italic run in *', () => {
    expect(runsToMarkdown([{ text: 'em', italic: true }])).toBe('*em*');
  });

  it('wraps a bold-italic run in ***', () => {
    expect(runsToMarkdown([{ text: 'both', bold: true, italic: true }])).toBe('***both***');
  });

  it('joins adjacent runs without separators', () => {
    expect(
      runsToMarkdown([
        { text: 'a ' },
        { text: 'b', bold: true },
        { text: ' c' },
      ]),
    ).toBe('a **b** c');
  });

  it('escapes literal asterisks in plain text', () => {
    expect(runsToMarkdown([{ text: 'a*b' }])).toBe('a\\*b');
  });

  it('escapes literal backslashes in plain text', () => {
    expect(runsToMarkdown([{ text: 'a\\b' }])).toBe('a\\\\b');
  });
});

describe('runsToMarkdown then markdownToRuns', () => {
  const flags = (runs: StyledRun[]) => runs.flatMap((r) => [...r.text].map((ch) => `${ch}${r.bold ? 'B' : ''}${r.italic ? 'I' : ''}`));

  it.each<[string, StyledRun[]]>([
    ['two italic runs', [{ text: 'a', italic: true }, { text: 'b', italic: true, fontSize: 9 }]],
    ['two bold runs', [{ text: 'a', bold: true }, { text: 'b', bold: true, underline: true }]],
    ['italic then bold italic', [{ text: 'a', italic: true }, { text: 'b', bold: true, italic: true }]],
    ['bold italic then italic', [{ text: 'a', bold: true, italic: true }, { text: 'b', italic: true }]],
    ['bold then italic', [{ text: 'a', bold: true }, { text: 'b', italic: true }]],
  ])('keeps each character\'s flags across %s', (_, runs) => {
    expect(flags(markdownToRuns(runsToMarkdown(runs)))).toEqual(flags(runs));
  });
});

describe('markdownToRuns', () => {
  it('returns a single plain run for unstyled text', () => {
    expect(markdownToRuns('hello')).toEqual([{ text: 'hello' }]);
  });

  it('parses **bold**', () => {
    expect(markdownToRuns('**bold**')).toEqual([{ text: 'bold', bold: true }]);
  });

  it('parses *italic*', () => {
    expect(markdownToRuns('*italic*')).toEqual([{ text: 'italic', italic: true }]);
  });

  it('parses ***bold italic***', () => {
    expect(markdownToRuns('***both***')).toEqual([{ text: 'both', bold: true, italic: true }]);
  });

  it('parses mixed inline styles', () => {
    expect(markdownToRuns('a **b** c')).toEqual([
      { text: 'a ' },
      { text: 'b', bold: true },
      { text: ' c' },
    ]);
  });

  it('parses bold containing italic', () => {
    expect(markdownToRuns('**a *b* c**')).toEqual([
      { text: 'a ', bold: true },
      { text: 'b', bold: true, italic: true },
      { text: ' c', bold: true },
    ]);
  });

  it('preserves embedded newlines inside a run (does not split)', () => {
    expect(markdownToRuns('a\nb')).toEqual([{ text: 'a\nb' }]);
  });

  it('honors backslash escapes for asterisks', () => {
    expect(markdownToRuns('a\\*b')).toEqual([{ text: 'a*b' }]);
  });

  it('round-trips plain → md → runs → md', () => {
    const md = '**hello** *world*';
    expect(runsToMarkdown(markdownToRuns(md))).toBe(md);
  });
});

describe('custom run grammars', () => {
  /** The two flags the markdown subset has no spelling for. */
  const EXTENDED: RunGrammar = {
    markers: [
      ...MARKDOWN_RUN_GRAMMAR.markers,
      { delimiter: '~', repeat: 2, flags: ['strikethrough'] },
      { delimiter: '_', repeat: 1, flags: ['underline'] },
    ],
  };

  it('reads markers the default grammar has no spelling for', () => {
    expect(markdownToRuns('a ~~b~~ _c_', EXTENDED)).toEqual([
      { text: 'a ' },
      { text: 'b', strikethrough: true },
      { text: ' ' },
      { text: 'c', underline: true },
    ]);
  });

  it('writes them back', () => {
    const runs = [{ text: 'b', strikethrough: true }, { text: 'c', underline: true }];
    expect(runsToMarkdown(runs, EXTENDED)).toBe('~~b~~_c_');
  });

  it('escapes every delimiter the grammar names, not just the default ones', () => {
    // `~` and `_` are literal text under the default grammar and must survive
    // it unescaped; under EXTENDED they are markers and must not.
    expect(runsToMarkdown([{ text: 'a~b_c' }])).toBe('a~b_c');
    expect(runsToMarkdown([{ text: 'a~b_c' }], EXTENDED)).toBe('a\\~b\\_c');
    expect(markdownToRuns('a\\~b\\_c', EXTENDED)).toEqual([{ text: 'a~b_c' }]);
  });

  it('nests markers when no single one spells the whole run', () => {
    // EXTENDED has no one marker for bold + strikethrough.
    expect(runsToMarkdown([{ text: 'x', bold: true, strikethrough: true }], EXTENDED))
      .toBe('**~~x~~**');
  });

  it('drops a flag the grammar cannot spell, keeping the text', () => {
    expect(runsToMarkdown([{ text: 'x', underline: true }])).toBe('x');
  });

  it('round-trips through a grammar that renames the delimiters entirely', () => {
    const shouty: RunGrammar = {
      markers: [{ delimiter: '!', repeat: 1, flags: ['bold'] }],
    };
    expect(markdownToRuns('a !b!', shouty)).toEqual([
      { text: 'a ' },
      { text: 'b', bold: true },
    ]);
    // `*` is ordinary text here, and is left alone in both directions.
    expect(runsToMarkdown([{ text: 'a*b' }], shouty)).toBe('a*b');
  });
});

describe('a delimiter run no marker fits', () => {
  const STRIKE = { markers: [{ delimiter: '~', repeat: 2, flags: ['strikethrough' as const] }] };

  it('reads a lone delimiter as text when the shortest marker is longer', () => {
    expect(markdownToRuns('5~10', STRIKE)).toEqual([{ text: '5~10' }]);
  });

  it('still reads the marker when the run is long enough', () => {
    expect(markdownToRuns('a~~b~~', STRIKE)).toEqual([{ text: 'a' }, { text: 'b', strikethrough: true }]);
  });
});

describe('runsToMarkdown with an empty styled run', () => {
  it('writes nothing for it, so it cannot turn its flags on for what follows', () => {
    const md = runsToMarkdown([{ text: '', bold: true }, { text: 'x' }]);
    expect(md).toBe('x');
    expect(markdownToRuns(md)).toEqual([{ text: 'x' }]);
  });
});

describe('run grammar delimiters', () => {
  it('refuses a delimiter of more than one UTF-16 unit, in the writer and the reader alike', () => {
    for (const delimiter of ['\u{1f31f}', '~~', '']) {
      const g: RunGrammar = { markers: [{ delimiter, repeat: 1, flags: ['bold'] }] };
      expect(() => runsToMarkdown([{ text: 'a', bold: true }], g)).toThrow(/delimiter/);
      expect(() => markdownToRuns('a', g)).toThrow(/delimiter/);
    }
  });

  it('refuses a backslash delimiter, which the reader takes for an escape', () => {
    const g: RunGrammar = { markers: [{ delimiter: '\\', repeat: 1, flags: ['bold'] }] };
    expect(() => runsToMarkdown([{ text: '\\x', bold: true }], g)).toThrow(/backslash/);
    expect(() => markdownToRuns('\\x\\', g)).toThrow(/backslash/);
  });

  it('refuses a line-break delimiter, since line breaks are text inside a run', () => {
    for (const delimiter of ['\n', '\r', '\v', '\f', '\u0085', '\u2028', '\u2029']) {
      const g: RunGrammar = { markers: [{ delimiter, repeat: 1, flags: ['underline'] }] };
      expect(() => markdownToRuns(`a${delimiter}b${delimiter}c`, g)).toThrow(/line break/);
      expect(() => runsToMarkdown([{ text: 'a', underline: true }], g)).toThrow(/line break/);
    }
  });

  it('reads and writes a flag listed twice in a marker as listed once', () => {
    const twice: RunGrammar = { markers: [
      { delimiter: '!', repeat: 1, flags: ['bold', 'bold'] },
      { delimiter: '~', repeat: 1, flags: ['bold', 'italic', 'bold', 'underline'] },
    ] };
    const once: RunGrammar = { markers: [
      { delimiter: '!', repeat: 1, flags: ['bold'] },
      { delimiter: '~', repeat: 1, flags: ['bold', 'italic', 'underline'] },
    ] };
    for (const md of ['!a!', '~a~', 'x~a!b!~y']) expect(markdownToRuns(md, twice)).toEqual(markdownToRuns(md, once));
    const runs: StyledRun[] = [{ text: 'a', bold: true }, { text: 'b', bold: true, italic: true, underline: true }];
    expect(runsToMarkdown(runs, twice)).toBe(runsToMarkdown(runs, once));
    expect(markdownToRuns(runsToMarkdown(runs, twice), twice)).toEqual(runs);
  });

  it('refuses a repeat that is not a positive integer, which no delimiter run could be read as', () => {
    for (const repeat of [0, -1, 1.5, NaN]) {
      const g: RunGrammar = { markers: [{ delimiter: '~', repeat, flags: ['underline'] }] };
      expect(() => markdownToRuns('a~b', g)).toThrow(/positive integer/);
      expect(() => runsToMarkdown([{ text: 'x', underline: true }], g)).toThrow(/positive integer/);
    }
  });
});

describe('markdownToRuns with a marker nothing closes', () => {
  it('reads the marker as literal text', () => {
    expect(markdownToRuns('5 * 3 = 15')).toEqual([{ text: '5 * 3 = 15' }]);
    expect(markdownToRuns('2**10')).toEqual([{ text: '2**10' }]);
    expect(markdownToRuns('ends with *')).toEqual([{ text: 'ends with *' }]);
  });

  it('keeps the pairs that do close', () => {
    expect(markdownToRuns('*a* 5 * 3')).toEqual([{ text: 'a', italic: true }, { text: ' 5 * 3' }]);
    expect(markdownToRuns('**b** 2**10')).toEqual([{ text: 'b', bold: true }, { text: ' 2**10' }]);
    expect(markdownToRuns('***x*** y *')).toEqual([{ text: 'x', bold: true, italic: true }, { text: ' y *' }]);
  });
});

describe('markdownToRuns on a long delimiter run', () => {
  it('scans the run once, so a pasted divider of asterisks reads at once', () => {
    const t = performance.now();
    // Every `***` pair closes; the `**` left over turns bold on with nothing to close it.
    expect(markdownToRuns('*'.repeat(200_000))).toEqual([{ text: '**' }]);
    expect(performance.now() - t).toBeLessThan(2000);
  });
});

describe('markdownToRuns with an unmatched marker before balanced ones', () => {
  it('reads the unmatched opener as text, keeping the later pair', () => {
    expect(markdownToRuns('*intro ***bold italic***')).toEqual([
      { text: '*intro ' },
      { text: 'bold italic', bold: true, italic: true },
    ]);
  });

  it('reads many later pairs in one pass', () => {
    const input = `*start ${'***word '.repeat(20_000)}`;
    const t = performance.now();
    const runs = markdownToRuns(input);
    expect(performance.now() - t).toBeLessThan(2000);
    expect(runs[0]).toEqual({ text: '*start ' });
    expect(runs[1]).toEqual({ text: 'word ', bold: true, italic: true });
  });
});

describe('runsToMarkdown over a surrogate pair runs split', () => {
  it('writes the pair whole, styled by the run holding its high surrogate', () => {
    expect(runsToMarkdown([{ text: '\uD83D', bold: true }, { text: '\uDE00' }])).toBe('**\u{1F600}**');
    expect(runsToMarkdown([{ text: 'a\uD83D' }, { text: '', italic: true }, { text: '\uDE00b', bold: true }]))
      .toBe('a\u{1F600}**b**');
  });
});

it('rejects two markers with the same spelling in both directions', () => {
  const grammar: RunGrammar = {
    markers: [
      { delimiter: '~', repeat: 2, flags: ['strikethrough'] },
      { delimiter: '~', repeat: 2, flags: ['underline'] },
    ],
  };
  expect(() => markdownToRuns('~~a~~', grammar)).toThrow(/duplicate/i);
  expect(() => runsToMarkdown([{ text: 'a', underline: true }], grammar)).toThrow(/duplicate/i);
});

it('writes the bold preset only when the explicit weight can be represented by it', () => {
  expect(runsToMarkdown([
    { text: 'regular', bold: true, fontWeight: 400 },
    { text: ' heavy', bold: true, fontWeight: 900 },
    { text: ' bold', fontWeight: 700 },
  ])).toBe('regular heavy** bold**');
});

it('never adds styling to a span to retain styling on a longer span', () => {
  const grammar: RunGrammar = {
    markers: [
      { delimiter: '*', repeat: 1, flags: ['italic'] },
      { delimiter: '*', repeat: 2, flags: ['bold'] },
      { delimiter: '*', repeat: 3, flags: ['underline'] },
    ],
  };
  const input = [{ text: 'a' }, { text: 'b'.repeat(100), bold: true, italic: true }, { text: 'c', italic: true }];
  const output = markdownToRuns(runsToMarkdown(input, grammar), grammar);
  expect(output.map((r) => r.text).join('')).toBe(input.map((r) => r.text).join(''));
  expect(output[0]).toEqual({ text: 'a' });
  expect(output.every((r) => !r.underline)).toBe(true);
});
