import { describe, expect, it } from 'vitest';
import { parseSvg } from './parse';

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
