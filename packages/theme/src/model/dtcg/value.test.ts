import { describe, expect, it } from 'vitest';
import { parseTokenValue, serializeTokenValue, tokenValueFromText } from './value';

describe('serializeTokenValue', () => {
  it('renders a cubic bezier the way a stylesheet spells it', () => {
    expect(serializeTokenValue('cubicBezier', [0.33, 1, 0.68, 1])).toBe('cubic-bezier(0.33, 1, 0.68, 1)');
  });

  it('quotes only the family names holding whitespace', () => {
    expect(serializeTokenValue('fontFamily', ['Oswald', 'Helvetica Neue Condensed', '-apple-system', 'sans-serif'])).toBe(
      "Oswald, 'Helvetica Neue Condensed', -apple-system, sans-serif",
    );
  });

  it('quotes and escapes a family holding a quote, and quotes one that is not an identifier', () => {
    const stack = ["Joe's Hand", '3Dumb', 'a, b', 'serif'];
    const css = serializeTokenValue('fontFamily', stack);
    expect(css).toBe("'Joe\\'s Hand', '3Dumb', 'a, b', serif");
    expect(parseTokenValue('fontFamily', css)).toEqual(stack);
  });

  it('keeps a var() or env() in a font stack bare', () => {
    expect(serializeTokenValue('fontFamily', ['Oswald Tabular', 'var(--wzl-font-ui)', 'env(--x, a b)'])).toBe(
      "'Oswald Tabular', var(--wzl-font-ui), env(--x, a b)",
    );
  });

  it('emits a family already quoted whole as it is', () => {
    const css = serializeTokenValue('fontFamily', ["'Helvetica Neue'", '"Joe\\"s"', 'sans-serif']);
    expect(css).toBe(`'Helvetica Neue', "Joe\\"s", sans-serif`);
    expect(parseTokenValue('fontFamily', css)).toEqual(['Helvetica Neue', 'Joe"s', 'sans-serif']);
  });

  it('joins any other list with commas', () => {
    expect(serializeTokenValue('string', ['a', 'b'])).toBe('a, b');
  });

  it('stringifies a scalar', () => {
    expect(serializeTokenValue('dimension', '8px')).toBe('8px');
    expect(serializeTokenValue('number', 4)).toBe('4');
  });
});

describe('parseTokenValue', () => {
  it('keeps a whole reference as the alias string whatever the type', () => {
    for (const type of ['fontFamily', 'cubicBezier', 'color', 'dimension']) {
      expect(parseTokenValue(type, ' {font-mono} ')).toBe('{font-mono}');
      expect(parseTokenValue(type, '{font.mono}')).toBe('{font.mono}');
    }
  });

  it('reads a cubic bezier back as its four numbers', () => {
    expect(parseTokenValue('cubicBezier', 'cubic-bezier(0.1, 0.2, 0.3, 0.4)')).toEqual([0.1, 0.2, 0.3, 0.4]);
  });

  it('keeps a half-typed bezier as text rather than throwing it away', () => {
    expect(parseTokenValue('cubicBezier', 'cubic-bezier(0.1, 0.2')).toBe('cubic-bezier(0.1, 0.2');
  });

  it('keeps a bezier with a blank part as text rather than reading the blank as 0', () => {
    expect(parseTokenValue('cubicBezier', '0.32, 0, 0.67, ')).toBe('0.32, 0, 0.67,');
    expect(parseTokenValue('cubicBezier', 'cubic-bezier(,,,)')).toBe('cubic-bezier(,,,)');
  });

  it('strips the quotes a font stack carries', () => {
    expect(parseTokenValue('fontFamily', "Inter, 'Helvetica Neue', sans-serif")).toEqual([
      'Inter',
      'Helvetica Neue',
      'sans-serif',
    ]);
  });

  it('keeps the quotes on a family that would mean something else bare', () => {
    const css = `"serif", 'System-UI', 'var(--x)', '"A"', 'Inter', sans-serif`;
    const stack = ['"serif"', "'System-UI'", "'var(--x)'", `'"A"'`, 'Inter', 'sans-serif'];
    expect(parseTokenValue('fontFamily', css)).toEqual(stack);
    expect(serializeTokenValue('fontFamily', stack)).toBe(`"serif", 'System-UI', 'var(--x)', '"A"', Inter, sans-serif`);
  });

  it('reads a hex escape that names no character as U+FFFD, as CSS does', () => {
    expect(parseTokenValue('fontFamily', "'a\\ffffff b'")).toEqual(['a\uFFFDb']);
    expect(parseTokenValue('fontFamily', "'a\\0 b'")).toEqual(['a\uFFFDb']);
    expect(parseTokenValue('fontFamily', "'a\\d800 b'")).toEqual(['a\uFFFDb']);
    expect(parseTokenValue('fontFamily', "'a\\41 b'")).toEqual(['aAb']);
  });

  it('reads a var() in a font stack as one piece, unquoted', () => {
    const css = "'Oswald Tabular', var(--wzl-font-ui, 'A, B', sans-serif), serif";
    const stack = ['Oswald Tabular', "var(--wzl-font-ui, 'A, B', sans-serif)", 'serif'];
    expect(parseTokenValue('fontFamily', css)).toEqual(stack);
    expect(serializeTokenValue('fontFamily', stack)).toBe(css);
  });

  it('leaves anything else as the text it was', () => {
    expect(parseTokenValue('color', '  #123456 ')).toBe('#123456');
  });

  it('round-trips the values weasel actually pins', () => {
    for (const [type, value] of [
      ['cubicBezier', [0.33, 1, 0.68, 1]],
      ['fontFamily', ['Oswald', 'Helvetica Neue Condensed', 'system-ui', 'sans-serif']],
    ] as const) {
      expect(parseTokenValue(type, serializeTokenValue(type, value))).toEqual(value);
    }
  });
});

describe('tokenValueFromText', () => {
  it('keeps a list a list when its type has no list spelling, as PinRepair does', () => {
    expect(tokenValueFromText(undefined, 'Inter, serif', ['Inter', 'sans-serif'])).toEqual(['Inter', 'serif']);
    expect(tokenValueFromText('shadow', 'Inter, serif', ['Inter', 'sans-serif'])).toEqual(['Inter', 'serif']);
    expect(tokenValueFromText(undefined, '0, 0, 1, 1', [0.4, 0, 0.2, 1])).toEqual([0, 0, 1, 1]);
    expect(tokenValueFromText(undefined, 'Inter', 'Arial')).toBe('Inter');
  });

  it('stores a whole reference typed into a font token as the alias, not a one-family stack', () => {
    expect(tokenValueFromText('fontFamily', '{font-mono}', '{font-display}')).toBe('{font-mono}');
    expect(tokenValueFromText('fontFamily', '{font-mono}', ['Inter', 'serif'])).toBe('{font-mono}');
  });

  it('stores a weight typed over nothing as a number, and keeps a weight written as text text', () => {
    expect(tokenValueFromText('fontWeight', '500', undefined)).toBe(500);
    expect(tokenValueFromText('fontWeight', '500', '400')).toBe('500');
    expect(tokenValueFromText('fontWeight', '500', 400)).toBe(500);
    expect(tokenValueFromText('number', '1.5', undefined)).toBe(1.5);
  });

  it('keeps a list on a number token a list', () => {
    expect(tokenValueFromText('number', '1, 3', [1, 2])).toEqual([1, 3]);
    expect(tokenValueFromText('number', '0, 0, 1, 1', [0.4, 0, 0.2, 1])).toEqual([0, 0, 1, 1]);
  });
});
