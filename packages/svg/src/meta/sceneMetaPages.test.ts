/** A document's page list in the scene vocabulary, as `svgDocumentPages` reads it. */
import { describe, expect, it } from 'vitest';
import { withAlpha01 } from '@weasel-js/paint';
import type { ParseResult } from '../types';
import { pageElements, svgDocumentBackground, svgDocumentPages } from './sceneMetaPages';
import { parseSvg } from '../read/parse';
import { svgNodesToKitDrafts } from '../unpack/unpack';

const listing = (...pages: Record<string, string>[]): Pick<ParseResult, 'documentMeta'> =>
  ({ documentMeta: { wzs: { elements: { page: pages.map((attrs) => ({ attrs })) } } } });

describe('svgDocumentPages', () => {
  it('reads a page of a finite, positive size, with its name', () => {
    expect(svgDocumentPages(listing({ id: 'p', name: 'Cover', width: '100', height: '50' })))
      .toEqual([{ id: 'p', name: 'Cover', width: 100, height: 50 }]);
  });

  it.each([['Infinity', '50'], ['50', 'Infinity'], ['', '50'], ['50', ' '], ['-5', '50']])('reads no pages from a page %s by %s', (width, height) => {
    expect(svgDocumentPages(listing({ id: 'p', width: '100', height: '50' }, { id: 'q', width, height }))).toBeUndefined();
  });

  it('round-trips a collapsed page beside a normal page', () => {
    const pages = [{ id: 'p', width: 0, height: 50 }, { id: 'q', width: 100, height: 50 }];
    expect(svgDocumentPages(listing(...pageElements(pages).map((e) => e.attrs)))).toEqual(pages);
  });

  it("keeps each page's meta through a write and a read", () => {
    const pages = [{ id: 'p', width: 10, height: 20, meta: { 'diagram:graph': { nodes: ['a'] } } }, { id: 'q', width: 1, height: 1 }];
    expect(svgDocumentPages(listing(...pageElements(pages).map((e) => e.attrs)))).toEqual(pages);
  });

  it('reads a page whose meta is not a JSON object without it', () => {
    expect(svgDocumentPages(listing({ id: 'p', width: '1', height: '1', meta: '[1' })))
      .toEqual([{ id: 'p', width: 1, height: 1 }]);
  });

  it('reads no pages from a list naming one page twice, or one with no id', () => {
    expect(svgDocumentPages(listing({ id: 'p', width: '1', height: '1' }, { id: 'p', width: '1', height: '1' }))).toBeUndefined();
    expect(svgDocumentPages(listing({ width: '1', height: '1' }))).toBeUndefined();
  });
});

const background = (attrs = '') => `<path wzs:role="background" d="M0 0H100V100H0Z" fill="#ff0000" ${attrs}/>`;
const pageGroup = (children: string, attrs = '') => `<g wzs:role="page" wzs:page-id="p1" ${attrs}>${children}</g>`;
const parse = (body: string) => parseSvg(
  `<svg xmlns="http://www.w3.org/2000/svg" xmlns:wzs="urn:weasel-js:scene">${body}</svg>`,
  { keepHidden: true },
);

describe('svgDocumentBackground', () => {
  it.each([background('display="none"'), pageGroup(background(), 'display="none"')])(
    'ignores a hidden background when restoring the color from %s',
    (hidden) => {
      expect(svgDocumentBackground(parse(hidden))).toBeUndefined();
      expect(svgDocumentBackground(parse(hidden + background()))).toBe('#ff0000');
    },
  );

  it('reads a page background in document order and folds in page opacity', () => {
    const child = background('opacity="0.5" fill-opacity="0.5"');
    const parsed = parse(pageGroup(child, 'opacity="0.5"') + background());
    expect(svgDocumentBackground(parsed)).toBe(withAlpha01('#ff0000', 0.125));
  });

  it('ignores background markers inside ordinary groups', () => {
    expect(svgDocumentBackground(parse(`<g>${background()}</g>`))).toBeUndefined();
  });
});

describe('a page background inside a page\'s group', () => {
  it('is left out of the drafts, as one at the top is', () => {
    const parsed = parseSvg('<svg xmlns="http://www.w3.org/2000/svg" xmlns:wzs="urn:weasel-js:scene">'
      + '<g wzs:role="page" wzs:page-id="p1"><path wzs:role="background" d="M0 0H100V100H0Z" fill="#fff"/><path d="M10 10H20V20H10Z"/></g></svg>');
    let n = 0;
    const drafts = svgNodesToKitDrafts(parsed, () => `d${++n}`);
    expect(drafts).toHaveLength(1);
    expect(drafts[0]).toMatchObject({ kind: 'mark', page: 'p1', pose: { x: 10, width: 10 } });
  });
});
