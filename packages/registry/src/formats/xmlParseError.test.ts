import { describe, expect, it } from 'vitest';
import { xmlParseError } from './xmlParseError';

const parse = (text: string, type: DOMParserSupportedType = 'application/xml') => new DOMParser().parseFromString(text, type);
const SVG = 'xmlns="http://www.w3.org/2000/svg"';
const XHTML = 'xmlns="http://www.w3.org/1999/xhtml"';

describe('xmlParseError', () => {
  it('finds the error a parser reports for text that is not well-formed', () => {
    expect(xmlParseError(parse('<a><b></a>'))).toBeDefined();
    expect(xmlParseError(parse('<a><b></a>', 'image/svg+xml'))).toBeDefined();
  });

  it('takes a well-formed document\'s own parsererror element, with or without a namespace, for none', () => {
    expect(xmlParseError(parse('<a><parsererror>mine</parsererror></a>'))).toBeUndefined();
    expect(xmlParseError(parse('<a xmlns:x="urn:x"><x:parsererror/></a>'))).toBeUndefined();
  });

  it('takes an XHTML parsererror an SVG holds in a foreignObject for the file\'s own', () => {
    const svg = `<svg ${SVG}><foreignObject><div ${XHTML}><parsererror>Example</parsererror></div></foreignObject></svg>`;
    expect(xmlParseError(parse(svg, 'image/svg+xml'))).toBeUndefined();
    expect(xmlParseError(parse(`<svg ${SVG}><foreignObject><parsererror ${XHTML}><h3>Heading</h3></parsererror></foreignObject></svg>`))).toBeUndefined();
  });

  it('takes an XHTML parsererror first in the root for a report only in the shape a parser writes, opening with an h3', () => {
    expect(xmlParseError(parse(`<svg ${SVG}><parsererror ${XHTML}>Example</parsererror></svg>`))).toBeUndefined();
    expect(xmlParseError(parse(`<svg ${SVG}><parsererror ${XHTML}><p>Example</p></parsererror></svg>`))).toBeUndefined();
    expect(xmlParseError(parse(`<svg ${SVG}><parsererror ${XHTML}><h3>Errors:</h3><div>line 1</div></parsererror></svg>`))?.localName).toBe('parsererror');
  });

  it('finds the report first in the body of the html a parser wraps a broken document in, and nowhere else in it', () => {
    const wrapped = (inside: string) => parse(`<html ${XHTML}><body>${inside}</body></html>`);
    expect(xmlParseError(wrapped('<parsererror><h3>Errors:</h3></parsererror>'))?.localName).toBe('parsererror');
    expect(xmlParseError(wrapped('<p>text</p><parsererror><h3>Errors:</h3></parsererror>'))).toBeUndefined();
  });
});
