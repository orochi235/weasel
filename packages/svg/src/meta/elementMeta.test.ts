import { describe, expect, it } from 'vitest';
import { parseSvg } from '../read/parse';
import { serializeSvg } from '../write/serialize';

const namespaces = { m: 'urn:m' };
const doc = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" xmlns:m="urn:m">${body}</svg>`;
const SHAPE = '<defs><rect id="shape" width="5" height="5"/></defs>';

describe('declared metadata on elements that draw through others', () => {
  it('keeps it on a <use>', () => {
    const { nodes } = parseSvg(doc(`${SHAPE}<use href="#shape" m:label="Instance"/>`), { namespaces });
    expect(nodes).toMatchObject([{ kind: 'group', meta: { m: { attrs: { label: 'Instance' } } }, children: [{ kind: 'path' }] }]);
  });

  it('keeps it on a nested <svg>', () => {
    const { nodes } = parseSvg(doc('<svg m:label="Panel"><rect width="5" height="5"/></svg>'), { namespaces });
    expect(nodes).toMatchObject([{ kind: 'group', meta: { m: { attrs: { label: 'Panel' } } }, children: [{ kind: 'path' }] }]);
  });

  it('writes it back out', () => {
    const { nodes } = parseSvg(doc(`${SHAPE}<use href="#shape" m:label="Instance"/><svg m:label="Panel"><rect width="5" height="5"/></svg>`), { namespaces });
    const svg = serializeSvg(nodes, { viewBox: { x: 0, y: 0, width: 10, height: 10 }, namespaces });
    expect(svg).toContain('m:label="Instance"');
    expect(svg).toContain('m:label="Panel"');
  });

  it('adds no group to a <use> or nested <svg> without any', () => {
    const { nodes } = parseSvg(doc(`${SHAPE}<use href="#shape"/><svg><rect width="5" height="5"/></svg>`), { namespaces });
    expect(nodes.map((n) => n.kind)).toEqual(['path', 'path']);
  });
});

describe('writing nested metadata for a subset of its namespaces', () => {
  it('leaves out the attributes and elements in namespaces it does not declare', () => {
    const both = { a: 'urn:a', b: 'urn:b' };
    const { nodes } = parseSvg(
      '<svg xmlns="http://www.w3.org/2000/svg" xmlns:a="urn:a" xmlns:b="urn:b">'
      + '<g><a:record b:key="K" plain="P"><b:value>V</b:value><a:note>N</a:note></a:record><rect width="1" height="1"/></g></svg>',
      { namespaces: both },
    );
    const svg = serializeSvg(nodes, { viewBox: { x: 0, y: 0, width: 1, height: 1 }, namespaces: { a: 'urn:a' } });
    expect(svg).toContain('<a:record plain="P"><a:note>N</a:note></a:record>');
    expect(svg).not.toContain('b:');
    expect(new DOMParser().parseFromString(svg, 'image/svg+xml').getElementsByTagName('parsererror')).toHaveLength(0);
  });
});
