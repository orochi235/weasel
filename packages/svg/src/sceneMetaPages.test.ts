/** A document's page list in the scene vocabulary, as `svgDocumentPages` reads it. */
import { describe, expect, it } from 'vitest';
import type { ParseResult } from './types';
import { svgDocumentPages } from './sceneMetaPages';

const listing = (...pages: Record<string, string>[]): Pick<ParseResult, 'documentMeta'> =>
  ({ documentMeta: { wzs: { elements: { page: pages.map((attrs) => ({ attrs })) } } } });

describe('svgDocumentPages', () => {
  it('reads a page of a finite, positive size, with its name', () => {
    expect(svgDocumentPages(listing({ id: 'p', name: 'Cover', width: '100', height: '50' })))
      .toEqual([{ id: 'p', name: 'Cover', width: 100, height: 50 }]);
  });

  it.each([['Infinity', '50'], ['50', 'Infinity'], ['0', '50'], ['-5', '50']])('reads no pages from a page %s by %s', (width, height) => {
    expect(svgDocumentPages(listing({ id: 'p', width: '100', height: '50' }, { id: 'q', width, height }))).toBeUndefined();
  });

  it('reads no pages from a list naming one page twice, or one with no id', () => {
    expect(svgDocumentPages(listing({ id: 'p', width: '1', height: '1' }, { id: 'p', width: '1', height: '1' }))).toBeUndefined();
    expect(svgDocumentPages(listing({ width: '1', height: '1' }))).toBeUndefined();
  });
});
