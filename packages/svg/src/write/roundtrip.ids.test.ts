import { describe, expect, it } from 'vitest';
import { parseSvg, serializeSvg } from '../index';

const svg = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">${body}</svg>`;

describe('an element id', () => {
  it('is kept on the node each element parses to', () => {
    const { nodes } = parseSvg(svg('<g id="g"><rect id="r" width="1" height="1"/><circle r="1"/></g><text id="t">hi</text>'));
    expect(nodes.map((n) => n.id)).toEqual(['g', 't']);
    const group = nodes[0];
    expect(group.kind === 'group' && group.children.map((c) => c.id)).toEqual(['r', undefined]);
  });

  it("is the <use>'s on what a <use> draws, never the copied element's", () => {
    const { nodes } = parseSvg(svg('<rect id="r" width="1" height="1"/><use id="u" href="#r" x="5"/><use href="#r" x="9"/>'));
    expect(nodes.map((n) => n.id)).toEqual(['r', 'u', undefined]);
  });

  it("is a nested <svg>'s on a group of its own, never its content's", () => {
    const one = parseSvg(svg('<svg id="panel"><rect id="shape" width="5" height="5"/></svg>')).nodes;
    expect(one).toMatchObject([{ kind: 'group', id: 'panel', children: [{ id: 'shape' }] }]);
    const two = parseSvg(svg('<svg id="panel"><rect id="a" width="5" height="5"/><rect id="b" width="5" height="5"/></svg>')).nodes;
    expect(two).toMatchObject([{ kind: 'group', id: 'panel', children: [{ id: 'a' }, { id: 'b' }] }]);
  });

  it("is a clipped shape's own, inside the group its clip makes", () => {
    const { nodes } = parseSvg(svg('<clipPath id="c"><rect width="1" height="1"/></clipPath><rect id="box" width="5" height="5" clip-path="url(#c)"/>'));
    expect(nodes).toHaveLength(1);
    expect(nodes[0].id).toBeUndefined();
    expect(nodes[0]).toMatchObject({ kind: 'group', clip: {}, children: [{ kind: 'path', id: 'box' }] });
  });

  it('is written back, and read back the same', () => {
    const { nodes } = parseSvg(svg('<g id="a&amp;b"><path id="p" d="M0 0L1 1" stroke="#000"/></g>'));
    const out = serializeSvg(nodes);
    expect(out).toContain('id="a&amp;b"');
    expect(parseSvg(out).nodes.map((n) => n.id)).toEqual(['a&b']);
  });
});
