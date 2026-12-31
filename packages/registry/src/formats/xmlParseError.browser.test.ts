import { describe, expect, it } from 'vitest';
import { xmlParseError } from './xmlParseError';

const SVG = 'xmlns="http://www.w3.org/2000/svg"';
const XHTML = 'xmlns="http://www.w3.org/1999/xhtml"';

describe.each(['image/svg+xml', 'application/xml'] as const)('xmlParseError on a real parser, as %s', (type) => {
  const parse = (text: string) => new DOMParser().parseFromString(text, type);

  it('finds the report the engine writes for text that is not well-formed, broken early or late', () => {
    for (const text of [`<svg ${SVG}><g></svg>`, '<', `<svg ${SVG}><rect/><g><rect></g></svg>`]) {
      const report = xmlParseError(parse(text));
      expect(report?.localName, text).toBe('parsererror');
      expect(report?.textContent ?? '', text).not.toBe('');
    }
  });

  it('takes a well-formed file\'s own XHTML parsererror for none', () => {
    const svg = `<svg ${SVG}><foreignObject><div ${XHTML}><parsererror>Example</parsererror></div></foreignObject></svg>`;
    expect(xmlParseError(parse(svg))).toBeUndefined();
    expect(xmlParseError(parse(`<svg ${SVG}><parsererror ${XHTML}>Example</parsererror></svg>`))).toBeUndefined();
  });
});
