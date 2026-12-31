import { describe, expect, it } from 'vitest';
import { inheritedPaintOf, withInheritedPaint } from '@weasel-js/core';
import { INHERIT } from '@weasel-js/paint';
import { parseSvg } from '../read/parse';
import { serializeSvg } from '../write/serialize';
import { svgNodesToKitDrafts } from '../unpack/unpack';
import { svgNodesFromKit, type SvgKitTree } from '../export/fromKit';
import { fitLeafXml } from './groupPaintXml';
import type { SvgGroupNode, SvgPathNode, SvgTextNode } from '../types';

const svg = (body: string): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${body}</svg>`;

function drafts(body: string) {
  let n = 0;
  return svgNodesToKitDrafts(parseSvg(svg(body)), () => `d${++n}`);
}

const RECT = '<rect x="0" y="0" width="10" height="10"/>';

describe('importing a group’s paint', () => {
  it('keeps a ramp a nested viewport resolves apart from the group’s as the shape’s own', () => {
    const read = (width: string) => parseSvg(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><linearGradient id="r" gradientUnits="userSpaceOnUse" x2="${width}">`
      + '<stop stop-color="red"/><stop offset="1"/></linearGradient><g fill="url(#r)" stroke="url(#r)"><svg width="50" height="50"><rect width="9" height="9"/></svg></g></svg>');
    const leaf = (width: string) => (read(width).nodes[0] as SvgGroupNode).children[0] as SvgPathNode;
    expect(leaf('100%').inherits).toBeUndefined();
    expect(leaf('100%').fill).toMatchObject({ paint: { to: { x: 50 } } });
    expect(leaf('60').inherits).toEqual({ fill: true, stroke: true });
  });

  it('leaves a shape whose pathLength measures its dashes a stroke of its own, through a round trip', () => {
    const body = '<g stroke="#ff0000" stroke-dasharray="2 2"><path d="M0 0H100" pathLength="10"/><path d="M0 0H100" pathLength="0"/><path d="M0 0H100" pathLength="100"/></g>';
    const read = (xml: string) => (parseSvg(xml).nodes[0] as SvgGroupNode).children as SvgPathNode[];
    const first = read(svg(body));
    expect(first.map((n) => n.inherits?.stroke)).toEqual([undefined, undefined, true]);
    const again = read(serializeSvg(parseSvg(svg(body)).nodes));
    for (const leaves of [first, again]) expect(leaves.map((n) => n.stroke?.dash)).toEqual([[20, 20], undefined, [2, 2]]);
  });

  it('leaves a shape its transform mirrors or turns the ramp it draws, and one it only scales the group’s', () => {
    const BOUNDS = '<linearGradient id="r"><stop stop-color="#ff0000"/><stop offset="1" stop-color="#0000ff"/></linearGradient>';
    const read = (xml: string) => (parseSvg(xml).nodes[0] as SvgGroupNode).children as SvgPathNode[];
    const body = `${BOUNDS}<g fill="url(#r)">${['scale(-1 1)', 'matrix(0 1 -1 0 0 0)', 'scale(2 3)'].map((t) => `<path d="M1 1H9V4Z" transform="${t}"/>`).join('')}`
      + '<g transform="scale(-1 1)"><path d="M1 1H9V4Z"/></g></g>';
    const first = read(svg(body));
    expect(first[0]!.inherits).toBeUndefined();
    expect(first[2]!.inherits).toEqual({ fill: true });
    expect((first[3] as unknown as SvgGroupNode).inherits).toBeUndefined();
    const ends = (n: SvgPathNode) => { const { from, to } = (n.fill as unknown as { paint: { from: unknown; to: unknown } }).paint; return [from, to]; };
    expect(ends(first[0]!)).toEqual([{ x: 1, y: 0 }, { x: 0, y: 0 }]);
    const again = read(serializeSvg(parseSvg(svg(body)).nodes));
    for (const i of [0, 1, 2]) expect(ends(again[i]!)).toEqual(ends(first[i]!));
  });

  it('gives the container the group’s fill and a child that sets none inherit', () => {
    const [g, leaf] = drafts(`<g fill="#ff0000">${RECT}</g>`);
    expect(g.kind).toBe('group');
    expect(g.data.fill).toMatchObject({ paint: { color: '#ff0000' } });
    expect(leaf.data).toMatchObject({ fill: INHERIT });
  });

  it('keeps a child’s own fill opacity as its own fill', () => {
    const [, leaf] = drafts(`<g fill="#ff0000"><rect width="10" height="10" fill-opacity="0.5"/></g>`);
    expect(leaf.data.fill).not.toBe(INHERIT);
    const parsed = parseSvg(svg(`<g fill="#ff0000"><g fill-opacity="0.5">${RECT}</g></g>`));
    const inner = (parsed.nodes[0] as { children: { inherits?: unknown }[] }).children[0];
    expect(inner.inherits).toBeUndefined();
    expect(serializeSvg(parseSvg(svg(`<g fill="#ff0000"><rect width="10" height="10" fill-opacity="0.5"/></g>`)).nodes))
      .toMatch(/<rect[^>]*fill-opacity="0.5"|<path[^>]*fill-opacity="0.5"/);
  });

  it('resolves a group’s currentColor at a child that sets its own color', () => {
    const [, leaf, inner, grand] = drafts(
      `<g fill="currentColor" stroke="currentColor" color="red"><rect width="10" height="10" color="blue"/>`
      + `<g color="lime">${RECT}</g></g>`,
    );
    expect(leaf.data).toMatchObject({ fill: { paint: { color: '#0000ff' } }, stroke: { paint: { color: '#0000ff' } } });
    expect(inner.data.fill).toMatchObject({ paint: { color: '#00ff00' } });
    expect(grand.data).toMatchObject({ fill: INHERIT });
  });

  it('keeps a child’s own fill', () => {
    const [, leaf] = drafts(`<g fill="#ff0000"><rect width="10" height="10" fill="#0000ff"/></g>`);
    expect(leaf.data).toMatchObject({ fill: { paint: { color: '#0000ff' } } });
  });

  it('makes a group between them inherit too, so the chain reaches the source', () => {
    const [outer, inner, leaf] = drafts(`<g fill="#ff0000"><g>${RECT}</g></g>`);
    expect(outer.data.fill).toMatchObject({ paint: { color: '#ff0000' } });
    expect(inner.data.fill).toBe(INHERIT);
    expect(leaf.data).toMatchObject({ fill: INHERIT });
  });

  it('resolves a fill set on the root svg, which no container holds', () => {
    let n = 0;
    const [leaf] = svgNodesToKitDrafts(
      parseSvg(`<svg xmlns="http://www.w3.org/2000/svg" fill="#ff0000">${RECT}</svg>`), () => `d${++n}`,
    );
    expect(leaf.data).toMatchObject({ fill: { paint: { color: '#ff0000' } } });
  });

  it('takes a group’s stroke whole only when the child sets no stroke property', () => {
    const [g, takes, own] = drafts(
      `<g stroke="#000000" stroke-width="2">${RECT}<rect width="10" height="10" stroke-width="5"/></g>`,
    );
    expect(g.data.stroke).toMatchObject({ paint: { color: '#000000' }, width: 2 });
    expect(takes.data).toMatchObject({ stroke: INHERIT });
    expect(own.data).toMatchObject({ stroke: { paint: { color: '#000000' }, width: 5 } });
  });

  it('resolves a gradient onto each child rather than inheriting it', () => {
    const [, leaf] = drafts(
      '<defs><linearGradient id="g"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient></defs>'
      + `<g fill="url(#g)">${RECT}</g>`,
    );
    expect((leaf.data as { fill?: unknown }).fill).not.toBe(INHERIT);
  });

  it('keeps its own stroke on a child that bakes a scale into its geometry', () => {
    const [leaf] = parseSvg(svg('<g stroke="#000000" stroke-width="2"><path transform="scale(3)" d="M0 0L10 0"/></g>')).nodes
      .flatMap((g) => (g.kind === 'group' ? g.children : [])) as SvgPathNode[];
    expect(leaf.inherits?.stroke).toBeUndefined();
    expect(leaf.stroke).toMatchObject({ width: 6 });
    const back = parseSvg(serializeSvg(parseSvg(svg('<g stroke="#000000" stroke-width="2"><path transform="scale(3)" d="M0 0L10 0"/></g>')).nodes)).nodes;
    const again = (back[0] as { children: SvgPathNode[] }).children[0];
    expect(again.stroke).toMatchObject({ width: 6 });
    // A move alone leaves the width as the group's, so the child still takes it.
    const [moved] = (parseSvg(svg('<g stroke="#000000" stroke-width="2"><path transform="translate(3 0)" d="M0 0L10 0"/></g>')).nodes[0] as { children: SvgPathNode[] }).children;
    expect(moved.inherits?.stroke).toBe(true);
  });

  it('keeps its own stroke on a group whose transform scales it, so its children take the scaled width', () => {
    const body = '<g stroke="#000000" stroke-width="2"><g transform="scale(3)"><path d="M0 0L10 0"/></g><g transform="translate(3 0)"><path d="M0 0L10 0"/></g></g>';
    const [scaled, moved] = (parseSvg(svg(body)).nodes[0] as { children: SvgGroupNode[] }).children;
    expect(scaled.inherits?.stroke).toBeUndefined();
    expect(scaled.stroke).toMatchObject({ width: 6 });
    expect((scaled.children[0] as SvgPathNode).inherits).toEqual({ stroke: true });
    expect(moved.inherits?.stroke).toBe(true);
  });

  it('keeps its own stroke on a text whose transform scales it', () => {
    const textIn = (t: string) => (parseSvg(svg(`<g stroke="#000000" stroke-width="2"><text transform="${t}">hi</text></g>`)).nodes[0] as { children: { inherits?: { stroke?: true } }[] }).children[0];
    expect(textIn('scale(3)').inherits?.stroke).toBeUndefined();
    expect(textIn('translate(3 0)').inherits?.stroke).toBe(true);
  });

  it('keeps its own stroke on a child whose stroke does not scale', () => {
    const [, leaf] = drafts(`<g stroke="#000000" stroke-width="2"><rect width="10" height="10" vector-effect="non-scaling-stroke"/></g>`);
    expect(leaf.data).not.toMatchObject({ stroke: INHERIT });
    expect(leaf.data).toMatchObject({ stroke: { width: { px: 2 } } });
  });

  it('keeps its own user-space gradient on a child that bakes a move into its geometry', () => {
    const body = '<defs><linearGradient id="u" gradientUnits="userSpaceOnUse" x1="0" x2="10">'
      + '<stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient></defs>'
      + '<g fill="url(#u)" stroke="url(#u)"><rect transform="translate(100 0)" width="10" height="10"/></g>';
    const [leaf] = (parseSvg(svg(body)).nodes.find((n) => n.kind === 'group') as { children: SvgPathNode[] }).children;
    expect(leaf.inherits).toBeUndefined();
    expect(leaf.fill).toMatchObject({ kind: 'gradient', paint: { from: { x: 100 } } });
    const back = parseSvg(serializeSvg(parseSvg(svg(body)).nodes)).nodes;
    const again = (back.find((n) => n.kind === 'group') as { children: SvgPathNode[] }).children[0];
    expect(again.fill).toMatchObject({ kind: 'gradient', paint: { from: { x: 100 } } });
  });

  it('resolves a child faded further than its group', () => {
    const [, leaf] = drafts(`<g fill="#ff0000"><rect width="10" height="10" opacity="0.5"/></g>`);
    expect((leaf.data as { fill?: unknown }).fill).not.toBe(INHERIT);
  });
});

describe('a paint a <g> states nothing of, or turns off', () => {
  const CLIP = '<clipPath id="c"><rect width="8" height="8"/></clipPath>';
  const OUTER = 'fill="#ff0000" stroke="#0000ff"';
  /** The fill and stroke the last draft of `body` shows, its containers' resolved. */
  const shown = (body: string) => {
    let n = 0;
    const all = svgNodesToKitDrafts(parseSvg(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:wzs="urn:weasel-js:scene">${CLIP}${body}</svg>`, { keepHidden: true }), () => `d${++n}`);
    const leaf = all.at(-1)!;
    const above: (typeof all)[number][] = [];
    for (let id = leaf.parentId; id !== null; id = above.at(-1)!.parentId) above.push(all.find((d) => d.id === id)!);
    const { fill, stroke } = withInheritedPaint(leaf.data as { fill?: unknown; stroke?: unknown }, inheritedPaintOf(leaf, above)) as Record<string, { paint: { color: string } } | null | undefined>;
    return [fill?.paint.color, stroke?.paint.color];
  };
  const NONE = 'fill="none" stroke="none"';
  const HIDES = '<animate attributeName="display" from="none" to="inline" dur="1s"/>';

  it.each([
    ['a clip\u2019s wrapper', (attrs: string) => `<g ${OUTER}><g ${attrs}><rect clip-path="url(#c)" width="9" height="9"/></g></g>`],
    ['an animated display\u2019s wrapper', (attrs: string) => `<g ${OUTER}><g ${attrs}><rect id="r" display="none" width="9" height="9">${HIDES}</rect></g></g>`],
    ['a page', (attrs: string) => `<g ${OUTER}><g ${attrs} wzs:role="page" wzs:page-id="p">${RECT}</g></g>`],
    ['a mark\u2019s children', (attrs: string) => `<g ${OUTER} wzs:role="mark">${RECT}<g ${attrs}>${RECT}</g></g>`],
  ])('reaches a shape through %s, and is kept from it by a reset', (_name, body) => {
    expect(shown(body(''))).toEqual(['#ff0000', '#0000ff']);
    expect(shown(body(NONE))).toEqual([undefined, undefined]);
    expect(shown(body('style="stroke:initial"'))).toEqual(['#ff0000', undefined]);
  });

  it('keeps a stroke a group turns off through a write and a read', () => {
    const read = (xml: string) => (parseSvg(xml).nodes[0] as SvgGroupNode).children[0] as SvgGroupNode;
    const first = read(svg(`<g stroke="#ff0000"><g stroke="none">${RECT}</g></g>`));
    expect(first.stroke?.paint).toEqual({ kind: 'none' });
    expect(read(serializeSvg([{ kind: 'group', stroke: { paint: { kind: 'solid', color: '#ff0000' }, width: 1 }, children: [first] }])).stroke).toEqual(first.stroke);
  });
});

describe('exporting a container’s paint', () => {
  type N = { kind: string; data: unknown; pose: { x: number; y: number; width: number; height: number } };
  const box = { x: 0, y: 0, width: 10, height: 10 };
  const path = { kind: 'rect', x: 0, y: 0, width: 10, height: 10 };
  const tree = (group: unknown, children: Record<string, unknown>): SvgKitTree => {
    const nodes: Record<string, N> = { g: { kind: 'group', data: group, pose: box } };
    for (const [id, data] of Object.entries(children)) nodes[id] = { kind: 'mark', data: { path, ...(data as object) }, pose: box };
    return { roots: ['g'], childrenOf: (id) => (id === 'g' ? Object.keys(children) : []), get: (id) => nodes[id] };
  };
  const RED = { paint: { kind: 'solid', color: '#ff0000' } };

  it('writes the container’s fill on the group and none on a child that inherits it', () => {
    const out = serializeSvg(svgNodesFromKit(tree({ fill: RED }, { a: { fill: INHERIT } })));
    expect(out).toMatch(/<g [^>]*fill="#ff0000"/);
    expect(out).toMatch(/<path d="[^"]*"(?![^>]*\bfill=)[^>]*\/>/);
  });

  it('resets on a child that does not inherit what the group sets', () => {
    const group = { stroke: { paint: { kind: 'solid', color: '#000000' }, width: 2, dash: [4, 2] } };
    const out = serializeSvg(svgNodesFromKit(tree(group, {
      a: { stroke: { paint: { kind: 'solid', color: '#00ff00' }, width: 1 } },
    })));
    expect(out).toMatch(/<path [^>]*stroke-dasharray="none"/);
  });

  it('keeps a grandparent’s stroke from a child that inherits a zero-width one', () => {
    const solid = (color: string, width: number) => ({ paint: { kind: 'solid', color }, width });
    const nodes: Record<string, N> = {
      a: { kind: 'group', data: { stroke: solid('#ff0000', 2) }, pose: box },
      b: { kind: 'group', data: { stroke: solid('#0000ff', 0) }, pose: box },
      c: { kind: 'group', data: { stroke: INHERIT }, pose: box },
      l: { kind: 'mark', data: { path, stroke: INHERIT }, pose: box },
      m: { kind: 'mark', data: { path, stroke: INHERIT }, pose: box },
    };
    const kids: Record<string, string[]> = { a: ['b'], b: ['l', 'c'], c: ['m'] };
    const tree: SvgKitTree = { roots: ['a'], childrenOf: (id) => kids[id] ?? [], get: (id) => nodes[id] };
    const out = serializeSvg(svgNodesFromKit(tree));
    const paths = out.match(/<path [^>]*>/g)!;
    expect(paths).toHaveLength(2);
    for (const p of paths) expect(p).toContain('stroke="none"');
  });

  it('states none on a container with no paint inside one with a paint', () => {
    const nodes: Record<string, N> = {
      a: { kind: 'group', data: { fill: RED, stroke: { ...RED, width: 2 } }, pose: box },
      b: { kind: 'group', data: {}, pose: box },
      l: { kind: 'mark', data: { path, fill: INHERIT, stroke: INHERIT }, pose: box },
    };
    const kids: Record<string, string[]> = { a: ['b'], b: ['l'] };
    const tree: SvgKitTree = { roots: ['a'], childrenOf: (id) => kids[id] ?? [], get: (id) => nodes[id] };
    const outer = svgNodesFromKit(tree)[0] as SvgGroupNode;
    expect(outer.children[0]).toMatchObject({ fill: { kind: 'none' }, stroke: { paint: { kind: 'none' } } });
  });

  it('reads back as the same inheritance', () => {
    const out = serializeSvg(svgNodesFromKit(tree({ fill: RED }, { a: { fill: INHERIT }, b: { fill: { paint: { kind: 'solid', color: '#0000ff' } } } })));
    let n = 0;
    const [g, a, b] = svgNodesToKitDrafts(parseSvg(out), () => `d${++n}`);
    expect(g.data.fill).toEqual({ paint: { color: '#ff0000' } });
    expect(a.data).toMatchObject({ fill: INHERIT });
    expect(b.data).toMatchObject({ fill: { paint: { color: '#0000ff' } } });
  });
});

describe('fitLeafXml', () => {
  it('reads a start tag past a > inside a quoted attribute value', () => {
    const out = fitLeafXml('<path d="M0 0" inkscape:label="a > b"/>', undefined, new Set(['fill']));
    expect(out).toBe('<path d="M0 0" inkscape:label="a > b" fill="#000000"/>');
    expect(new DOMParser().parseFromString(`<svg xmlns:inkscape="x">${out}</svg>`, 'image/svg+xml')
      .getElementsByTagName('parsererror')).toHaveLength(0);
  });
});

describe('a leaf inheriting its group’s translucent fill, with a stroke written as its outline', () => {
  it('writes the outline opaque, at its own fill-opacity rather than the group’s', () => {
    const half = { kind: 'solid' as const, color: '#ff0000', opacity: 0.5 };
    const path: SvgPathNode = {
      kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 40, height: 20 }, fill: half, inherits: { fill: true },
      stroke: { paint: { kind: 'solid', color: '#000000' }, width: 2, vertexWidths: [1, 3, 1, 3] },
    };
    const out = serializeSvg([{ kind: 'group', fill: half, children: [path] }]);
    const body = out.slice(out.indexOf('</defs>') + 1);
    const outline = [...body.matchAll(/<path [^>]*>/g)].map((m) => m[0]).find((p) => p.includes('stroke-outline'))!;
    expect(outline).toBeDefined();
    expect(outline).toMatch(/fill="#000000"/);
    expect(outline).toMatch(/fill-opacity="1"/);
  });

  it('resets on a later element only the paints it states, or does not inherit', () => {
    const out = fitLeafXml('<path d="M0 0"/><path d="M1 1" fill="#000"/><path d="M2 2"/>', { fill: true }, new Set(['fill', 'fill-opacity']));
    expect(out).toBe('<path d="M0 0"/><path d="M1 1" fill="#000" fill-opacity="1"/><path d="M2 2"/>');
  });
});

describe('exporting a path drawn otherwise than its group’s stroke', () => {
  const stroke = { paint: { kind: 'solid' as const, color: '#000000' }, width: 1, markerEnd: { key: 'arrow' } };
  const red = { kind: 'solid' as const, color: '#ff0000' };
  const closed = (...subs: number[][]): SvgPathNode['path'] => {
    const commands: number[] = [];
    const coords: number[] = [];
    for (const sub of subs) {
      for (let i = 0; i < sub.length; i += 2) commands.push(i === 0 ? 0 : 1);
      commands.push(4);
      coords.push(...sub);
    }
    return { kind: 'polygon', commands, coords, fillRule: 'nonzero' } as unknown as SvgPathNode['path'];
  };
  /** The markup after the marker definitions. */
  const inGroup = (path: SvgPathNode['path']) => {
    const out = serializeSvg([{
      kind: 'group', fill: red, stroke, children: [{ kind: 'path', path, fill: red, stroke, inherits: { fill: true, stroke: true } }],
    }]);
    return out.slice(out.indexOf('</defs>'));
  };

  it('keeps a closed path from taking the end marker the group sets', () => {
    const out = inGroup(closed([0, 0, 10, 0, 10, 10]));
    expect(out).toMatch(/<path [^>]*marker-end="none"/);
  });

  it('keeps the fill piece of a marked path from taking the group’s stroke', () => {
    const out = inGroup(closed([0, 0, 10, 0, 10, 10], [20, 0, 30, 0, 30, 10]));
    const first = out.match(/<path [^>]*>/)![0];
    expect(first).toContain('stroke="none"');
  });
});

describe('exporting a run with a paint of its own in a text that takes its group’s', () => {
  const half = { kind: 'solid' as const, color: '#ff0000', opacity: 0.5 };
  const stroke = { paint: half, width: 3, cap: 'round' as const, dash: [4, 2] };
  const run = (own: object): string => {
    const text: SvgTextNode = {
      kind: 'text', x: 0, y: 0, width: 80, height: 20, text: 'ab', inherits: { fill: true, stroke: true },
      runs: [{ text: 'a' }, { text: 'b', ...own }],
    };
    const spans = serializeSvg([{ kind: 'group', fill: half, stroke, children: [text] }]).match(/<tspan[^>]*>/g)!;
    expect(spans.filter((s) => / (?:fill|stroke)/.test(s))).toHaveLength(Object.keys(own).length === 0 ? 0 : 1);
    return spans.find((s) => / (?:fill|stroke)/.test(s)) ?? '';
  };

  it('paints an opaque fill at its own opacity', () => {
    expect(run({ fill: { paint: { kind: 'solid', color: '#0000ff' } } })).toMatch(/fill="#0000ff" fill-opacity="1"/);
  });

  it('takes none of the group’s stroke beside its own', () => {
    const own = run({ stroke: { paint: { kind: 'solid', color: '#0000ff' }, width: 1 } });
    for (const attr of ['stroke-opacity="1"', 'stroke-linecap="butt"', 'stroke-dasharray="none"']) expect(own).toContain(attr);
    expect(own).not.toContain('fill');
  });

  it('draws no stroke where its own has no paint', () => {
    expect(run({ stroke: { width: 1 } })).toContain('stroke="none"');
  });

  it('states nothing where it sets neither', () => {
    run({});
  });
});
