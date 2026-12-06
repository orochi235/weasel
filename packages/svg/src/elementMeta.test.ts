import { describe, expect, it } from 'vitest';
import { parseSvg } from './parse';
import { serializeSvg } from './serialize';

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
