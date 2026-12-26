import { describe, expect, it } from 'vitest';
import { NESTING_LIMIT, parseSvg } from './parse';

describe('parseSvg on a whole document', () => {
  it('reads a metadata element named parsererror in a declared namespace', () => {
    const out = parseSvg(
      '<svg xmlns="http://www.w3.org/2000/svg">'
      + '<parsererror xmlns="urn:app">Saved diagnostic</parsererror><rect width="1" height="1"/></svg>',
      { namespaces: { app: 'urn:app' } },
    );
    expect(out.error).toBeUndefined();
    expect(out.nodes).toMatchObject([{ kind: 'path' }]);
    expect(out.documentMeta?.app?.elements?.parsererror).toHaveLength(1);
  });

  it('still refuses malformed XML', () => {
    expect(parseSvg('<svg xmlns="http://www.w3.org/2000/svg"><rect></svg>').error).toMatch(/SVG parse error/);
  });
});

describe('deeply nested metadata', () => {
  const deep = (depth: number) => '<svg xmlns="http://www.w3.org/2000/svg" xmlns:app="urn:app">'
    + '<app:a>'.repeat(depth) + 'leaf' + '</app:a>'.repeat(depth) + '<rect width="1" height="1"/></svg>';

  it('keeps metadata to the nesting limit and warns, which a deep enough tree overflowed the stack reading', () => {
    const out = parseSvg(deep(NESTING_LIMIT + 100), { namespaces: { app: 'urn:app' } });
    expect(out.error).toBeUndefined();
    expect(out.nodes).toHaveLength(1);
    expect(out.warnings).toContain(`metadata nests more than ${NESTING_LIMIT} deep; what is deeper is dropped`);
    let el = out.documentMeta!.app!.elements!.a[0];
    let depth = 1;
    while (el.children?.a) { el = el.children.a[0]; depth++; }
    expect(depth).toBe(NESTING_LIMIT);
  });

  it('keeps metadata within the limit whole', () => {
    const out = parseSvg(deep(3), { namespaces: { app: 'urn:app' } });
    expect(out.warnings).toEqual([]);
    expect(out.documentMeta!.app!.elements!.a[0].children!.a[0].children!.a[0].text).toBe('leaf');
  });
});

describe('the scene vocabulary beside the namespaces a caller names', () => {
  const doc = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:s="urn:weasel-js:scene" s:pages="2"><rect width="1" height="1" s:locked="true"/></svg>';
  const own = parseSvg(doc);

  it.each([
    ['another prefix for its URI', { scene: 'urn:weasel-js:scene' }],
    ['its prefix for another URI', { wzs: 'urn:app' }],
  ])('is read under its own prefix, and warned of, given %s', (_, namespaces) => {
    const out = parseSvg(doc, { namespaces });
    expect(own.documentMeta).toEqual({ wzs: { attrs: { pages: '2' } } });
    expect(out.documentMeta).toEqual(own.documentMeta);
    expect(out.nodes).toEqual(own.nodes);
    expect(out.warnings).toEqual([expect.stringContaining('namespaces: ')]);
  });

  it('is named again without a warning', () => {
    expect(parseSvg(doc, { namespaces: { wzs: 'urn:weasel-js:scene' } }).warnings).toEqual([]);
  });
});
