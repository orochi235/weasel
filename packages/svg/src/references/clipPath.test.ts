import { boundsOfPath } from '@weasel-js/geom';
import { describe, expect, it } from 'vitest';
import { parseSvg } from '../read/parse';
import { serializeSvg } from '../write/serialize';
import type { SvgGroupNode } from '../types';

const CLIP = '<clipPath id="c"><rect x="1" y="2" width="3" height="4"/></clipPath>';
const parse = (body: string) => parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${CLIP}${body}</svg>`);
const INNER = '<rect width="9" height="9"/>';

describe('clip-path', () => {
  it('clips a group from the attribute', () => {
    const out = parse(`<g clip-path="url(#c)">${INNER}</g>`);
    expect((out.nodes[0] as SvgGroupNode).clip).toEqual({ kind: 'rect', x: 1, y: 2, width: 3, height: 4 });
    expect(out.warnings).toEqual([]);
  });

  it('clips a group from a style attribute and from a stylesheet', () => {
    const want = { kind: 'rect', x: 1, y: 2, width: 3, height: 4 };
    expect((parse(`<g style="clip-path:url(#c)">${INNER}</g>`).nodes[0] as SvgGroupNode).clip).toEqual(want);
    expect((parse(`<style>.k { clip-path: url(#c) }</style><g class="k">${INNER}</g>`).nodes[0] as SvgGroupNode).clip)
      .toEqual(want);
  });

  it.each([
    ['path', '<path clip-path="url(#c)" d="M0 0h9v9z"/>'],
    ['rect', '<rect style="clip-path:url(#c)" width="9" height="9"/>'],
    ['image', '<image clip-path="url(#c)" width="9" height="9" href="a.png" preserveAspectRatio="none"/>'],
    ['text', '<text clip-path="url(#c)">a</text>'],
  ])('clips a <%s> by wrapping it in a clipped group', (_tag, body) => {
    const out = parse(body);
    expect(out.warnings).toEqual([]);
    expect(out.nodes).toHaveLength(1);
    const g = out.nodes[0] as SvgGroupNode;
    expect(g.kind).toBe('group');
    expect(g.clip).toEqual({ kind: 'rect', x: 1, y: 2, width: 3, height: 4 });
    expect(g.children).toHaveLength(1);
  });

  it("reads a leaf's clip in the leaf's own user space, its transform included", () => {
    const out = parse(
      '<g transform="translate(10 0)"><rect clip-path="url(#c)" transform="translate(0 20)" width="9" height="9"/></g>',
    );
    const g = (out.nodes[0] as SvgGroupNode).children[0] as SvgGroupNode;
    expect(g.clip).toEqual({ kind: 'rect', x: 11, y: 22, width: 3, height: 4 });
  });

  it('keeps a hidden clipped leaf hidden', () => {
    const out = parseSvg(
      `<svg xmlns="http://www.w3.org/2000/svg">${CLIP}<rect clip-path="url(#c)" display="none" width="9" height="9"/></svg>`,
      { keepHidden: true },
    );
    expect(out.nodes[0]!.hidden).toBe(true);
  });

  it("applies the <clipPath>'s own transform to its shape", () => {
    const out = parseSvg(
      '<svg xmlns="http://www.w3.org/2000/svg"><clipPath id="t" transform="translate(100 0)">'
      + `<rect width="3" height="4" transform="translate(0 10)"/></clipPath><g clip-path="url(#t)">${INNER}</g></svg>`,
    );
    expect((out.nodes[0] as SvgGroupNode).clip).toEqual({ kind: 'rect', x: 100, y: 10, width: 3, height: 4 });
  });

  it('reads clip-rule, from the shape or the <clipPath>, and writes it back', () => {
    const HOLE = '<path d="M0 0h10v10h-10zM2 2h2v2h-2z"/>';
    for (const def of [
      `<clipPath id="e">${HOLE.replace('<path', '<path clip-rule="evenodd"')}</clipPath>`,
      `<clipPath id="e" clip-rule="evenodd">${HOLE}</clipPath>`,
    ]) {
      const out = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${def}<g clip-path="url(#e)">${INNER}</g></svg>`);
      const clip = (out.nodes[0] as SvgGroupNode).clip as { fillRule?: string };
      expect(clip.fillRule).toBe('evenodd');
      const again = parseSvg(serializeSvg(out.nodes));
      expect(((again.nodes[0] as SvgGroupNode).clip as { fillRule?: string }).fillRule).toBe('evenodd');
    }
  });

  it('says nothing about clip-path="none"', () => {
    expect(parse('<rect clip-path="none" width="9" height="9"/>').warnings).toEqual([]);
  });

  it.each(['initial', 'Unset', 'revert'])('clears the clip silently under clip-path: %s', (word) => {
    const out = parse(`<g clip-path="url(#c)" style="clip-path: ${word}">${INNER}</g>`);
    expect(out.warnings).toEqual([]);
    expect((out.nodes[0] as SvgGroupNode).clip).toBeUndefined();
  });
});

describe('a <clipPath> the kit cannot model whole', () => {
  const clipOf = (def: string) => {
    const out = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg"><rect id="r" width="2" height="2"/>${def}<g clip-path="url(#k)">${INNER}</g></svg>`);
    return { clip: (out.nodes[1] as SvgGroupNode).clip, warnings: out.warnings };
  };

  it('clips nothing, and warns, when a <use> sits beside its shape', () => {
    const { clip, warnings } = clipOf('<clipPath id="k"><rect width="3" height="4"/><use href="#r"/></clipPath>');
    expect(clip).toBeUndefined();
    expect(warnings.some((w) => w.includes('<clipPath id="k"> holds 2 shapes'))).toBe(true);
  });

  it('clips nothing, and warns, when its one shape is a <use> or <text>', () => {
    for (const child of ['<use href="#r"/>', '<text>a</text>']) {
      const { clip, warnings } = clipOf(`<clipPath id="k">${child}</clipPath>`);
      expect(clip).toBeUndefined();
      expect(warnings.some((w) => w.includes('<clipPath id="k"> holds a <'))).toBe(true);
    }
  });
});

describe('a <clipPath> with no geometry', () => {
  it.each([
    ['an empty path', '<path d=""/>'],
    ['a rect of no size', '<rect width="0" height="5"/>'],
    ['no shape at all', ''],
  ])('clips away all of its target: %s', (_name, child) => {
    const out = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg"><clipPath id="k">${child}</clipPath><g clip-path="url(#k)">${INNER}</g></svg>`);
    expect(out.warnings.filter((w) => /clip/i.test(w))).toEqual([]);
    const clip = (out.nodes[0] as SvgGroupNode).clip!;
    expect(clip).toMatchObject({ kind: 'rect', width: 0, height: 0 });
  });
});

describe('clip-path: inherit', () => {
  it("takes the parent's clip reference, in the child's own user space", () => {
    const out = parse(`<g clip-path="url(#c)"><g clip-path="inherit" transform="translate(10 0)">${INNER}</g></g>`);
    expect(out.warnings).toEqual([]);
    const inner = (out.nodes[0] as SvgGroupNode).children[0] as SvgGroupNode;
    expect(inner.clip).toEqual({ kind: 'rect', x: 11, y: 2, width: 3, height: 4 });
  });

  it('clips nothing where the parent sets no clip', () => {
    const out = parse(`<g><g style="clip-path: inherit">${INNER}</g></g>`);
    expect(out.warnings).toEqual([]);
    expect(((out.nodes[0] as SvgGroupNode).children[0] as SvgGroupNode).clip).toBeUndefined();
  });
});

describe('a <clipPath> shape that does not render', () => {
  const clipOf = (def: string) => {
    const out = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${def}<g clip-path="url(#k)">${INNER}</g></svg>`);
    return { clip: (out.nodes[0] as SvgGroupNode).clip, warnings: out.warnings };
  };

  it.each([
    ['display: none', '<clipPath id="k"><rect display="none" width="3" height="4"/></clipPath>'],
    ['visibility from the <clipPath>', '<clipPath id="k" visibility="hidden"><rect width="3" height="4"/></clipPath>'],
    ['visibility from an ancestor', '<defs style="visibility: collapse"><clipPath id="k"><rect width="3" height="4"/></clipPath></defs>'],
  ])('adds nothing, so its target is clipped away: %s', (_name, def) => {
    expect(clipOf(def).clip).toMatchObject({ kind: 'rect', width: 0, height: 0 });
  });

  it('is not counted beside the one shape that renders', () => {
    const { clip, warnings } = clipOf('<clipPath id="k"><rect width="3" height="4"/><circle display="none" r="9"/></clipPath>');
    expect(warnings).toEqual([]);
    expect(clip).toEqual({ kind: 'rect', x: 0, y: 0, width: 3, height: 4 });
  });
});

describe('a clip-path inside a <clipPath>', () => {
  const SMALL = '<clipPath id="small"><rect x="5" y="5" width="10" height="10"/></clipPath>';
  const boundsOf = (def: string) => {
    const out = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${SMALL}${def}<g clip-path="url(#k)">${INNER}</g></svg>`);
    expect(out.warnings).toEqual([]);
    return boundsOfPath((out.nodes[0] as SvgGroupNode).clip!);
  };

  it.each([
    ['on its shape', '<clipPath id="k"><rect width="100" height="100" clip-path="url(#small)"/></clipPath>'],
    ['on the <clipPath>', '<clipPath id="k" clip-path="url(#small)"><rect width="100" height="100"/></clipPath>'],
  ])('cuts the outline to the clip it names: %s', (_name, def) => {
    expect(boundsOf(def)).toMatchObject({ x: 5, y: 5, width: 10, height: 10 });
  });

  it("reads the shape's clip in the shape's own user space", () => {
    const def = '<clipPath id="k"><rect width="100" height="100" transform="translate(20 0)" clip-path="url(#small)"/></clipPath>';
    expect(boundsOf(def)).toMatchObject({ x: 25, y: 5, width: 10, height: 10 });
  });

  it('has no clip area where the clips name each other', () => {
    const out = parseSvg('<svg xmlns="http://www.w3.org/2000/svg">'
      + '<clipPath id="a" clip-path="url(#b)"><rect width="9" height="9"/></clipPath>'
      + '<clipPath id="b" clip-path="url(#a)"><rect width="9" height="9"/></clipPath>'
      + `<g clip-path="url(#a)">${INNER}</g></svg>`);
    const clip = (out.nodes[0] as SvgGroupNode).clip!;
    expect(boundsOfPath(clip).width * boundsOfPath(clip).height).toBe(0);
  });

  it('reads a chain of clips longer than the call stack is deep', () => {
    const n = 6000;
    const def = (i: number) => `<clipPath id="c${i}"${i + 1 < n ? ` clip-path="url(#c${i + 1})"` : ''}><path d="M0 0H9"/></clipPath>`;
    const out = parseSvg('<svg xmlns="http://www.w3.org/2000/svg">'
      + Array.from({ length: n }, (_, i) => def(i)).join('') + `<g clip-path="url(#c0)">${INNER}</g></svg>`);
    expect(out.error).toBeUndefined();
    expect(out.warnings).toEqual([]);
    expect(out.nodes).toHaveLength(1);
  });

  const square = (n: number, attrs = '') => `<rect width="${n}" height="${n}" ${attrs}/>`;

  it.each([
    ['through an escaped id, its decoded spelling left alone', 'm-1', 20,
      `<clipPath id="a" clip-path="url(#m%2D1)">${square(25)}</clipPath><clipPath id="m%2D1">${square(20)}</clipPath><clipPath id="m-1" clip-path="url(#a)">${square(30)}</clipPath>`],
    ['past a hidden shape that names it back', 'b', 5,
      `<clipPath id="a">${square(10)}${square(5, 'display="none" clip-path="url(#b)"')}</clipPath><clipPath id="b" clip-path="url(#a)">${square(5)}</clipPath>`],
    ['past a clip that is not modeled and names it back', 'b', 5,
      `<clipPath id="a" clip-path="url(#b)">${square(10)}${square(9)}</clipPath><clipPath id="b" clip-path="url(#a)">${square(5)}</clipPath>`],
  ])('is cut by the clips that contribute to it alone: %s', (_name, id, size, defs) => {
    const out = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${defs}<g clip-path="url(#${id})">${INNER}</g></svg>`);
    expect(boundsOfPath((out.nodes[0] as SvgGroupNode).clip!)).toMatchObject({ width: size, height: size });
  });

  it('clips nothing by an id whose own clip is not modeled, rather than by its decoded spelling', () => {
    const out = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg"><clipPath id="caf%C3%A9">${square(10)}${square(9)}</clipPath>`
      + `<clipPath id="café">${square(1)}</clipPath><g clip-path="url(#caf%C3%A9)">${INNER}</g></svg>`);
    expect((out.nodes[0] as SvgGroupNode).clip).toBeUndefined();
    expect(out.warnings).toContainEqual(expect.stringContaining('is not modeled; it clips nothing'));
  });
});
