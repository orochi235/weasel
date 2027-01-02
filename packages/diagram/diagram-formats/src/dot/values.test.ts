import { describe, expect, it } from 'vitest';
import { hexColor } from '../graphWrite';
import { dotColor, labelLines, quoteLabel, recordFields } from './values';

describe('DOT values', () => {
  it('writes CSS colors DOT cannot read as hex', () => {
    expect(hexColor('rgba(123, 167, 199, 0.08)')).toBe('#7ba7c714');
    expect(hexColor('rgb(255 0 0 / 50%)')).toBe('#ff000080');
    expect(hexColor('#abc')).toBe('#aabbcc');
    expect(hexColor('steelblue')).toBe('steelblue');
    expect(hexColor('rgb(100% 0% 50%)')).toBe('#ff0080');
    expect(hexColor('rgb(var(--x) 0 0)')).toBe('rgb(var(--x) 0 0)');
    expect(hexColor('hsl(120, 100%, 50%)')).toBe('#00ff00');
    expect(hexColor('hsl(0 100% 50% / 0.5)')).toBe('#ff000080');
    expect(hexColor('oklch(0.628 0.2577 29.23)')).toMatch(/^#[0-9a-f]{6}$/);
    expect(hexColor('color(srgb 0 0 1)')).toBe('#0000ff');
  });

  it('reads a color with space around it as the color itself, its alpha kept', () => {
    expect(hexColor(' #369f')).toBe(hexColor('#369f'));
    expect(hexColor(' #369f')).toBe('#336699ff');
    expect(hexColor(' steelblue ')).toBe('steelblue');
    expect(hexColor(' rgb(255 0 0 / 50%) ')).toBe('#ff000080');
  });

  it('writes a name as hex where DOT would read it as another X11 color', () => {
    expect(hexColor('green')).toBe('green');
    expect(hexColor('green', 'hex')).toBe('#008000');
    expect(hexColor('transparent', 'hex')).toBe('transparent');
    expect(dotColor(hexColor('gray', 'hex'))).toBe('#808080');
  });

  it('reads none, invis, and transparent as transparent, as Graphviz draws them', () => {
    expect(dotColor('none')).toBe('transparent');
    expect(dotColor('invis')).toBe('transparent');
    expect(dotColor('Invis')).toBe('transparent');
    expect(dotColor('transparent')).toBe('transparent');
  });

  it('reads a bare or X11 name as Graphviz draws it, and an SVG one as CSS', () => {
    expect(dotColor('green')).toBe('#00ff00');
    expect(dotColor('/x11/Gray')).toBe('#bebebe');
    expect(dotColor('purple')).toBe('#a020f0');
    expect(dotColor('/svg/green')).toBe('green');
    expect(dotColor('gray', 'svg')).toBe('gray');
    expect(dotColor('//gray', 'svg')).toBe('gray');
    expect(dotColor('3', 'blues9')).toBeUndefined();
    expect(dotColor('/x11/gray', 'svg')).toBe('#bebebe');
    expect(dotColor('gray50')).toBe('#7f7f7f');
    expect(dotColor('gray90')).toBe('#e5e5e5');
    expect(dotColor('grey100')).toBe('#ffffff');
    expect(dotColor('steelblue')).toBe('steelblue');
    expect(dotColor('red3')).toBe('#cd0000');
    expect(dotColor('SteelBlue1')).toBe('#63b8ff');
    expect(dotColor('navyblue')).toBe('#000080');
    expect(dotColor('/x11/LightGoldenrod')).toBe('#eedd82');
    expect(dotColor('constructor')).toBe('constructor');
  });

  it('reads back what it writes', () => {
    expect(dotColor(hexColor('rgba(0, 0, 255, 1)'))).toBe('#0000ffff');
    const lines = ['say "hi"', 'back\\slash'];
    expect(labelLines({ value: quoteLabel(lines).slice(1, -1), quoted: true }, 'n', 'g')).toEqual(lines);
  });

  it('reads an HTML label laid out over several source lines as Graphviz draws it', () => {
    const html = (value: string) => labelLines({ value, quoted: false, html: true }, 'n', 'g');
    expect(html('\n  <b>Bold</b><br/>\n  plain\n')).toEqual(['Bold', 'plain']);
    expect(html('<table>\n  <tr><td>A</td><td>B</td></tr>\n  <tr><td>C</td></tr>\n</table>')).toEqual(['A B', 'C']);
    expect(html('one<br/><br/>three')).toEqual(['one', '', 'three']);
  });

  it('reads entities in a plain label, as Graphviz does, and writes an & that would start one as &amp;', () => {
    expect(labelLines({ value: 'Fish &amp; Chips\\n&#169; 2026' }, undefined, '')).toEqual(['Fish & Chips', '© 2026']);
    expect(labelLines({ value: '\\N' }, 'a&amp;b', '')).toEqual(['a&b']);
    expect(quoteLabel(['&amp; & &#1; &x'])).toBe('"&amp;amp; & &amp;#1; &x"');
    for (const line of ['&amp;', '&#169;', 'a & b', '&quot;']) expect(labelLines({ value: quoteLabel([line]).slice(1, -1) }, undefined, '')).toEqual([line]);
  });

  it('breaks a plain label\'s line at a raw line break, as at \\n', () => {
    expect(labelLines({ value: 'first\nsecond\r\nthird\n' }, undefined, '')).toEqual(['first', 'second', 'third']);
  });

  it('keeps an escaped space at the end of a record field, trimming only raw spaces', () => {
    expect(recordFields('a\\  | b |\\ c ')).toEqual(['a\\ ', 'b', '\\ c']);
    expect(labelLines({ value: recordFields('a\\ |b')[0]! }, undefined, '')).toEqual(['a ']);
  });
});
