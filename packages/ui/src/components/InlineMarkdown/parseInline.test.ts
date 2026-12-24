import { describe, expect, it } from 'vitest';
import { parseInline, type InlineToken } from './parseInline';

describe('parseInline', () => {
  it('leaves two globs on one line as written', () => {
    for (const line of ['Copies src/*.ts to lib/*.js', 'Matches "*.ts" or "*.js"', 'Globs src/**/*.ts and lib/**/*.js']) {
      expect(parseInline(line)).toEqual([{ type: 'text', text: line }]);
    }
  });

  it('leaves a glob that follows punctuation as written', () => {
    expect(parseInline('Match *.ts;*.js')).toEqual([{ type: 'text', text: 'Match *.ts;*.js' }]);
  });

  it('keeps strong text whole inside emphasis', () => {
    expect(parseInline('*use **this** carefully*')).toEqual([
      { type: 'em', children: [
        { type: 'text', text: 'use ' },
        { type: 'strong', children: [{ type: 'text', text: 'this' }] },
        { type: 'text', text: ' carefully' },
      ] },
    ]);
  });

  it('keeps a glob whole inside emphasis', () => {
    expect(parseInline('*Check src/*.ts before release*')).toEqual([
      { type: 'em', children: [{ type: 'text', text: 'Check src/*.ts before release' }] },
    ]);
    expect(parseInline('*see src/**/*.ts*')).toEqual([{ type: 'em', children: [{ type: 'text', text: 'see src/**/*.ts' }] }]);
  });

  it('still closes a mark after punctuation before a space, punctuation, or the end', () => {
    expect(parseInline('say *"this"*. Or *"that"*, then')).toEqual([
      { type: 'text', text: 'say ' },
      { type: 'em', children: [{ type: 'text', text: '"this"' }] },
      { type: 'text', text: '. Or ' },
      { type: 'em', children: [{ type: 'text', text: '"that"' }] },
      { type: 'text', text: ', then' },
    ]);
  });

  it('still opens a mark before punctuation after a space', () => {
    expect(parseInline('say *"this"* now')).toEqual([
      { type: 'text', text: 'say ' },
      { type: 'em', children: [{ type: 'text', text: '"this"' }] },
      { type: 'text', text: ' now' },
    ]);
  });

  it('keeps a code span whole inside a mark', () => {
    expect(parseInline('*the `**` operator*')).toEqual([
      { type: 'em', children: [{ type: 'text', text: 'the ' }, { type: 'code', text: '**' }, { type: 'text', text: ' operator' }] },
    ]);
    expect(parseInline('**see `a**b`**')).toEqual([
      { type: 'strong', children: [{ type: 'text', text: 'see ' }, { type: 'code', text: 'a**b' }] },
    ]);
  });

  it('reads a shortcut whose key is `<`', () => {
    expect(parseInline('Zoom out: <kbd>Mod+<</kbd>')).toEqual([
      { type: 'text', text: 'Zoom out: ' },
      { type: 'keys', chord: 'Mod+<' },
    ]);
  });

  it('keeps a shortcut whole inside a mark or a link label', () => {
    expect(parseInline('[<kbd>Mod+]</kbd>](#bring-forward)')).toEqual([
      { type: 'link', href: '#bring-forward', children: [{ type: 'keys', chord: 'Mod+]' }] },
    ]);
    expect(parseInline('*press <kbd>Mod+*</kbd>*')).toEqual([
      { type: 'em', children: [{ type: 'text', text: 'press ' }, { type: 'keys', chord: 'Mod+*' }] },
    ]);
  });

  it('keeps a link whole inside a mark, so a mark in its address cannot close it', () => {
    expect(parseInline('*See [results](/search?q=*.ts)*')).toEqual([
      { type: 'em', children: [
        { type: 'text', text: 'See ' },
        { type: 'link', href: '/search?q=*.ts', children: [{ type: 'text', text: 'results' }] },
      ] },
    ]);
    expect(parseInline('**[a](/x**y)**')).toEqual([
      { type: 'strong', children: [{ type: 'link', href: '/x**y', children: [{ type: 'text', text: 'a' }] }] },
    ]);
  });

  it('keeps pairs of brackets in a link label, but no link', () => {
    expect(parseInline('[About items[index]](/guide)')).toEqual([
      { type: 'link', href: '/guide', children: [{ type: 'text', text: 'About items[index]' }] },
    ]);
    expect(parseInline('[a [b](/x) c](/y)')).toEqual([
      { type: 'text', text: '[a ' },
      { type: 'link', href: '/x', children: [{ type: 'text', text: 'b' }] },
      { type: 'text', text: ' c](/y)' },
    ]);
  });

  it('keeps balanced parentheses in a link address', () => {
    expect(parseInline('[x](https://en.wikipedia.org/wiki/Foo_(bar)) after')).toEqual([
      { type: 'link', href: 'https://en.wikipedia.org/wiki/Foo_(bar)', children: [{ type: 'text', text: 'x' }] },
      { type: 'text', text: ' after' },
    ]);
  });

  it('reads a triple mark as emphasis around strong, with no stray asterisk', () => {
    expect(parseInline('***important*** now')).toEqual([
      { type: 'em', children: [{ type: 'strong', children: [{ type: 'text', text: 'important' }] }] },
      { type: 'text', text: ' now' },
    ]);
  });

  it('closes strong or strikethrough text at the end of a longer run, leaving the rest to a mark inside', () => {
    expect(parseInline('**bold *em***')).toEqual([
      { type: 'strong', children: [{ type: 'text', text: 'bold ' }, { type: 'em', children: [{ type: 'text', text: 'em' }] }] },
    ]);
    expect(parseInline('~~a ~~b~~~~')).toEqual([
      { type: 'del', children: [{ type: 'text', text: 'a ' }, { type: 'del', children: [{ type: 'text', text: 'b' }] }] },
    ]);
  });

  it('gives strong text inside emphasis only its own stars, at either end', () => {
    const em = (...children: InlineToken[]): InlineToken => ({ type: 'em', children });
    const strong = (text: string): InlineToken => ({ type: 'strong', children: [{ type: 'text', text }] });
    expect(parseInline('*Use **this***')).toEqual([em({ type: 'text', text: 'Use ' }, strong('this'))]);
    expect(parseInline('***Save** before closing*')).toEqual([em(strong('Save'), { type: 'text', text: ' before closing' })]);
  });

  it('pairs a mark inside strikethrough before the strong text around it', () => {
    expect(parseInline('**see ~~old **word** here~~ now**')).toEqual([
      { type: 'strong', children: [
        { type: 'text', text: 'see ' },
        { type: 'del', children: [
          { type: 'text', text: 'old ' },
          { type: 'strong', children: [{ type: 'text', text: 'word' }] },
          { type: 'text', text: ' here' },
        ] },
        { type: 'text', text: ' now' },
      ] },
    ]);
  });

  it('keeps a directory wildcard inside emphasis, closing on it only at the end of the line', () => {
    expect(parseInline('*Copy src/* to backup*')).toEqual([{ type: 'em', children: [{ type: 'text', text: 'Copy src/* to backup' }] }]);
    expect(parseInline('*see src/*')).toEqual([{ type: 'em', children: [{ type: 'text', text: 'see src/' }] }]);
  });

  it('reads a symbol outside the basic plane beside a mark as it reads one inside', () => {
    for (const line of ['Match images/*scan📄*.png', 'Match images/*scan★*.png']) {
      expect(parseInline(line)).toEqual([{ type: 'text', text: line }]);
    }
    expect(parseInline('*Ready!*😀')).toEqual([{ type: 'em', children: [{ type: 'text', text: 'Ready!' }] }, { type: 'text', text: '😀' }]);
  });

  it('reads a run of marks that never close in time linear in its length', () => {
    // Characters read rather than time taken, which a busy machine stretches. A search or a slice reads all it passes.
    const charactersRead = (src: string): number => {
      let read = 0;
      const counted = new Proxy(Object(src) as object, {
        get(_, key) {
          if (key === 'length') return src.length;
          if (key === 'indexOf') {
            return (find: string, from = 0): number => {
              const found = src.indexOf(find, from);
              read += (found < 0 ? src.length : found + find.length) - from;
              return found;
            };
          }
          if (key === 'slice') {
            return (from?: number, to?: number): string => {
              const cut = src.slice(from, to);
              read += cut.length;
              return cut;
            };
          }
          read++;
          const value: unknown = Reflect.get(Object(src) as object, key);
          return typeof value === 'function' ? value.bind(src) : value;
        },
      }) as unknown as string;
      expect(parseInline(counted)).toEqual([{ type: 'text', text: src }]);
      return read;
    };
    const lines: [string, (n: number) => string][] = [
      ...['[', '[a', '[a [', '**a ', '~~a ', '<kbd>'].map((mark): [string, (n: number) => string] => [mark, (n) => mark.repeat(n)]),
      ['a star run before a word', (n) => `**Note ${'*'.repeat(n)}word`],
    ];
    for (const [name, line] of lines) {
      const short = charactersRead(line(1_000));
      const long = charactersRead(line(8_000));
      expect(short).toBeGreaterThanOrEqual(1_000);
      // Eight times the text: linear reads are about 8 times as many, quadratic ones 64.
      expect(long / short, name).toBeLessThan(9);
    }
  });

  it('keeps an escaped shortcut mark literal', () => {
    expect(parseInline('write \\<kbd>Mod+Z</kbd> for one')).toEqual([{ type: 'text', text: 'write <kbd>Mod+Z</kbd> for one' }]);
  });

  it('keeps a plain relative link and drops one with any other scheme', () => {
    expect(parseInline('[guide](guide.html)')).toEqual([{ type: 'link', href: 'guide.html', children: [{ type: 'text', text: 'guide' }] }]);
    expect(parseInline('[next](docs/page.md)')).toEqual([{ type: 'link', href: 'docs/page.md', children: [{ type: 'text', text: 'next' }] }]);
    for (const href of ['javascript:alert(1)', 'JavaScript:alert(1)', 'data:text/html,x', '\u0001javascript:alert(1)']) {
      expect(parseInline(`[x](${href})`)).toEqual([{ type: 'text', text: 'x' }]);
    }
  });
});
