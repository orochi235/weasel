import { describe, expect, it, vi } from 'vitest';
import { boundsOfPath } from '@weasel-js/geom';
import { parseSvg } from '../read/parse';
import { USE_ELEMENT_BUDGET } from './use';
import type { SvgGroupNode, SvgPathNode } from '../types';

const parse = (body: string) => parseSvg(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">${body}</svg>`);

describe('<use>', () => {
  it('draws the referenced shape moved by x, y and its transform, inheriting from the <use>', () => {
    const out = parse('<defs><rect id="r" width="2" height="3"/></defs><use href="#r" x="5" y="1" transform="translate(10 0)" fill="red"/>');
    expect(out.warnings).toEqual([]);
    const rect = out.nodes[0] as SvgPathNode;
    expect(rect.path).toEqual({ kind: 'rect', x: 15, y: 1, width: 2, height: 3 });
    expect(rect.fill).toEqual({ kind: 'solid', color: '#ff0000' });
  });

  it.each([
    ['a shape', '<rect id="target" width="10" height="10" opacity="inherit" clip-path="inherit"/>'],
    ['a symbol child', '<symbol id="target" opacity="inherit" clip-path="inherit"><rect width="10" height="10" opacity="inherit" clip-path="inherit"/></symbol>'],
    ['nested references', '<use id="target" href="#r" opacity="inherit" clip-path="inherit"/><rect id="r" width="10" height="10" opacity="inherit" clip-path="inherit"/>'],
  ])('resolves explicit opacity and clip inheritance on %s', (_kind, target) => {
    const out = parse(
      '<defs><clipPath id="c"><rect width="4" height="4"/></clipPath>' + target + '</defs>'
      + '<use href="#target" opacity="0.5" clip-path="url(#c)"/>',
    );
    expect(out.warnings).toEqual([]);
    const clip = { kind: 'rect', x: 0, y: 0, width: 4, height: 4 };
    const shape = { kind: 'group', clip, children: [{ kind: 'path', opacity: 0.5 }] };
    const instance = target.startsWith('<rect') ? shape : { kind: 'group', opacity: 0.5, clip, children: [shape] };
    expect(out.nodes).toMatchObject([{ kind: 'group', opacity: 0.5, clip, children: [instance] }]);
  });

  it("resolves a symbol's explicit display inheritance before drawing its children", () => {
    const out = parse(
      '<defs display="none"><symbol id="s" display="inherit"><rect width="2" height="2" display="inherit"/></symbol></defs>'
      + '<use href="#s" display="inline"/>',
    );
    expect(out.nodes.map((node) => node.kind)).toEqual(['path']);
  });

  it('reads xlink:href, and draws a <symbol>\'s children, which draw nothing in place', () => {
    const out = parse('<symbol id="s"><rect width="1" height="1"/><circle r="1"/></symbol><use xlink:href="#s"/>');
    expect(out.nodes.map((n) => n.kind)).toEqual(['path', 'path']);
    expect(out.warnings).toEqual([]);
  });

  it('leaves out what a container would: a hidden or failing child of a <symbol>, a foreign one, and a hidden target', () => {
    const out = parse(
      '<symbol id="s" xmlns:foo="urn:foo"><rect width="1" height="1"/><rect display="none" width="2" height="2"/>'
      + '<rect visibility="hidden" width="3" height="3"/><rect systemLanguage="zz" width="4" height="4"/><foo:bar/></symbol>'
      + '<defs><rect id="h" visibility="hidden" width="5" height="5"/></defs><use href="#s"/><use href="#h"/>',
    );
    expect(out.warnings).toEqual([]);
    expect(out.nodes.map((n) => (n as SvgPathNode).path)).toEqual([{ kind: 'rect', x: 0, y: 0, width: 1, height: 1 }]);
    const kept = parseSvg(
      '<svg xmlns="http://www.w3.org/2000/svg"><symbol id="s"><rect display="none" width="2" height="2"/></symbol><use href="#s"/></svg>',
      { keepHidden: true },
    );
    expect(kept.nodes.map((n) => n.hidden)).toEqual([true]);
  });

  it('leaves out a display="none" target, and keeps it hidden under keepHidden', () => {
    const body = '<svg xmlns="http://www.w3.org/2000/svg"><g id="a" display="none"><rect width="1" height="1"/></g><use href="#a" x="10"/></svg>';
    expect(parseSvg(body).nodes).toEqual([]);
    const kept = parseSvg(body, { keepHidden: true });
    expect(kept.nodes.map((n) => n.hidden)).toEqual([true, true]);
  });

  it('leaves out a display="none" symbol, and keeps its instance hidden under keepHidden', () => {
    const body = '<svg xmlns="http://www.w3.org/2000/svg"><symbol id="s" display="none"><rect width="1" height="1"/></symbol><use href="#s"/></svg>';
    expect(parseSvg(body).nodes).toEqual([]);
    expect(parseSvg(body, { keepHidden: true }).nodes.map((n) => n.hidden)).toEqual([true]);
  });

  it('draws a group it references, with what that group holds', () => {
    const out = parse('<g id="g"><rect width="1" height="1"/></g><use href="#g" x="4"/>');
    expect(out.nodes).toHaveLength(2);
    const copy = out.nodes[1] as SvgGroupNode;
    expect((copy.children[0] as SvgPathNode).path).toEqual({ kind: 'rect', x: 4, y: 0, width: 1, height: 1 });
  });

  it('stops at a reference cycle and at a missing target, and says so', () => {
    const out = parse('<g id="a"><use href="#b"/></g><g id="b"><use href="#a"/></g><use href="#self" id="self"/><use href="#none"/>');
    expect(out.warnings.some((w) => w.includes('reference cycle'))).toBe(true);
    expect(out.warnings).toContain('<use> references #none, which the document does not define');
  });
  it('stops an indirect reference cycle before resolving inherited display', () => {
    const out = parse(
      '<defs><g id="a" display="inherit"><use href="#b" display="inherit"/></g>'
      + '<g id="b" display="inherit"><use href="#a" display="inherit"/></g></defs>'
      + '<use href="#a" display="inherit"/>',
    );
    expect(out.warnings).toContain('<use> referencing #a is part of a reference cycle; it is not drawn');
  });

  it('counts a chain of references toward the nesting limit', () => {
    const n = 2000;
    const uses = Array.from({ length: n }, (_, i) => `<use id="u${i}" href="#u${i + 1}"/>`).join('');
    const out = parse(`<defs>${uses}<rect id="u${n}" width="1" height="1"/></defs><use href="#u0"/><rect width="2" height="2"/>`);
    expect(out.nodes.map((node) => (node as SvgPathNode).path)).toEqual([{ kind: 'rect', x: 0, y: 0, width: 2, height: 2 }]);
    expect(out.warnings.some((w) => /nest more than \d+ deep/.test(w))).toBe(true);
  });

  it('keeps a paint the <use> sets as its target\'s own, not its group\'s', () => {
    const out = parse('<defs><rect id="r" width="1" height="1"/></defs><g fill="red"><use href="#r" fill="blue"/><use href="#r"/></g>');
    const [own, taken] = (out.nodes[0] as SvgGroupNode).children as SvgPathNode[];
    expect(own.fill).toEqual({ kind: 'solid', color: '#0000ff' });
    expect(own.inherits).toBeUndefined();
    expect(taken.inherits).toEqual({ fill: true });
  });

  it('draws its target under the <use>\'s own opacity and clip-path', () => {
    const out = parse(
      '<defs><rect id="r" width="10" height="10"/><clipPath id="c"><rect width="4" height="4"/></clipPath></defs>'
      + '<use href="#r" x="2" opacity="0.5" clip-path="url(#c)"/>',
    );
    expect(out.warnings).toEqual([]);
    const g = out.nodes[0] as SvgGroupNode;
    expect(g.kind).toBe('group');
    expect(g.opacity).toBe(0.5);
    expect(g.clip).toBeDefined();
    expect((g.children[0] as SvgPathNode).path).toMatchObject({ x: 2 });
  });

  it('draws a descendant that turns visibility back on under a hidden <use>', () => {
    const out = parse('<defs><g id="g"><rect visibility="visible" width="1" height="1"/><circle r="1"/></g></defs><use href="#g" visibility="hidden"/>');
    const g = out.nodes[0] as SvgGroupNode;
    expect(g.children.map((n) => (n as SvgPathNode).path.kind)).toEqual(['rect']);
  });

  it('reads an em length on its target against the font size the <use> gives it', () => {
    const out = parse(
      '<defs><rect id="r" width="2em" height="1em"/><g id="s"><circle r="1em"/></g></defs>'
      + '<use href="#r" font-size="40"/><use href="#s" font-size="10" x="1em"/>',
    );
    expect(out.warnings).toEqual([]);
    expect((out.nodes[0] as SvgPathNode).path).toEqual({ kind: 'rect', x: 0, y: 0, width: 80, height: 40 });
    const circle = (out.nodes[1] as SvgGroupNode).children[0] as SvgPathNode;
    const box = boundsOfPath(circle.path);
    expect(box.width).toBeCloseTo(20);
    expect(box.x).toBeCloseTo(0);
  });

  it('leaves out a <symbol> whose conditions fail', () => {
    expect(parse('<symbol id="s" systemLanguage="zz"><rect width="1" height="1"/></symbol><use href="#s"/>').nodes).toEqual([]);
  });

  it('draws a <symbol>\'s children through its own transform and under its own opacity', () => {
    const out = parse('<symbol id="s" opacity="0.5" transform="translate(10 0)"><rect width="1" height="1"/></symbol><use href="#s"/>');
    expect(out.warnings).toEqual([]);
    const g = out.nodes[0] as SvgGroupNode;
    expect(g.opacity).toBe(0.5);
    expect((g.children[0] as SvgPathNode).path).toEqual({ kind: 'rect', x: 10, y: 0, width: 1, height: 1 });
  });

  it('keeps a paint a <symbol> sets as its children\'s own, not the group\'s around the <use>', () => {
    const out = parse('<symbol id="s" fill="blue" stroke="green"><rect width="1" height="1"/></symbol><g fill="red" stroke="black"><use href="#s"/></g>');
    const rect = (out.nodes[0] as SvgGroupNode).children[0] as SvgPathNode;
    expect(rect.fill).toEqual({ kind: 'solid', color: '#0000ff' });
    expect(rect.inherits).toBeUndefined();
  });

  it('keeps as its copy\'s own a group\'s stroke its transform scales', () => {
    const out = parse('<defs><line id="l" x2="10"/></defs><g stroke="black" stroke-width="2"><use href="#l" transform="scale(3)"/><use href="#l" x="5"/></g>');
    const [scaled, moved] = (out.nodes.find((n) => n.kind === 'group') as SvgGroupNode).children as SvgPathNode[];
    expect(scaled.stroke).toMatchObject({ width: 6 });
    expect(scaled.inherits).toBeUndefined();
    expect(moved.inherits).toEqual({ stroke: true });
  });

  it('resolves a percentage on its target against the viewport the <use> is in', () => {
    const out = parseSvg(
      '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><defs><rect id="r" width="50%" height="1"/></defs>'
      + '<svg width="100" height="100"><use href="#r"/></svg></svg>',
    );
    expect(out.warnings).toEqual([]);
    expect((out.nodes[0] as SvgPathNode).path).toMatchObject({ width: 50 });
  });

  it.each<[string, string, string, { width: number; height: number }]>([
    ['a symbol by the <use>\'s size', '<symbol id="s"><rect width="100%" height="100%"/></symbol>', 'width="40" height="20"', { width: 40, height: 20 }],
    ['a symbol by its own size', '<symbol id="s" width="30" height="10"><rect width="100%" height="100%"/></symbol>', '', { width: 30, height: 10 }],
    ['a symbol by the <use>\'s size over its own', '<symbol id="s" width="30" height="10"><rect width="100%" height="100%"/></symbol>', 'width="40"', { width: 40, height: 10 }],
    ['a symbol by a percentage of the viewport the <use> is in', '<symbol id="s"><rect width="100%" height="100%"/></symbol>', 'width="50%" height="auto"', { width: 200, height: 200 }],
    ['an <svg> by the <use>\'s size over its own', '<svg id="s" width="30" height="10"><rect width="100%" height="100%"/></svg>', 'width="40"', { width: 40, height: 10 }],
  ])('resolves a percentage in an instance of %s', (_what, target, size, box) => {
    const out = parseSvg(
      `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200"><defs>${target}</defs><use href="#s" ${size}/></svg>`,
    );
    expect((out.nodes[0] as SvgPathNode).path).toMatchObject(box);
  });

  it("places a <symbol>'s content at its own x and y, inside its transform, and clips it there", () => {
    const out = parse('<clipPath id="c"><rect width="4" height="4"/></clipPath>'
      + '<symbol id="s" x="12" y="8" transform="scale(2)" clip-path="url(#c)"><rect width="10" height="10"/></symbol><use href="#s" x="20"/>');
    expect(out.nodes).toMatchObject([{
      kind: 'group', clip: { x: 44, y: 16, width: 8, height: 8 }, children: [{ path: { x: 44, y: 16, width: 20, height: 20 } }],
    }]);
  });

  it("reads a gradient's percentages in the viewport each <use> sizes", () => {
    const rect = '<rect width="100%" height="9" fill="url(#g)"/>';
    const out = parse('<linearGradient id="g" gradientUnits="userSpaceOnUse" x2="100%"><stop stop-color="red"/><stop offset="1"/></linearGradient>'
      + `<symbol id="s">${rect}</symbol><defs><svg id="v">${rect}</svg></defs>`
      + ['s', 'v'].map((id) => `<use href="#${id}" width="50"/><use href="#${id}" width="80"/>`).join(''));
    expect(out.nodes.map((n) => (n as SvgPathNode).fill)).toMatchObject([50, 80, 50, 80].map((x) => ({ paint: { to: { x } } })));
  });

  it.each([
    ['a <use> sizes to nothing', '<symbol id="s"><rect width="9" height="9"/></symbol><use href="#s" width="0" height="20"/>', 0],
    ['a <symbol> sizes to nothing', '<symbol id="s" height="0"><rect width="9" height="9"/></symbol><use href="#s"/>', 0],
    ['a <symbol> sizes to nothing and its <use> does not', '<symbol id="s" width="0"><rect width="9" height="9"/></symbol><use href="#s" width="5"/>', 1],
    ['a nested <svg> sizes to nothing', '<svg width="0" height="9"><rect width="9" height="9"/></svg>', 0],
    ['a view box gives no area', '<symbol id="s" viewBox="0 0 0 9"><rect width="9" height="9"/></symbol><use href="#s"/>', 0],
  ])('draws nothing in a viewport %s', (_what, body, drawn) => {
    expect(parse(body).nodes).toHaveLength(drawn);
  });

  /** `<defs>` of `target`, whose undrawn part is a tenth of the budget, then twenty references to it and one to a rect. */
  const heavy = (target: (inert: string) => string): string => `<defs>${target('<rect/>'.repeat(USE_ELEMENT_BUDGET / 10))}<rect id="seen" width="1" height="1"/></defs>`
    + `${'<use href="#t"/>'.repeat(20)}<use href="#seen"/>`;

  it.each<[string, (inert: string) => string, number]>([
    ['a hidden target', (inert) => `<g id="t" display="none">${inert}</g>`, 1],
    ['the <defs> of a symbol', (inert) => `<symbol id="t"><defs>${inert}</defs><rect width="1" height="1"/></symbol>`, 21],
    ['a hidden group in a target', (inert) => `<g id="t"><g style="display:none">${inert}</g></g>`, 21],
    ['what a <switch> passes over', (inert) => `<switch id="t"><rect width="1" height="1"/><g>${inert}</g></switch>`, 21],
  ])('spends none of the budget on %s', (_what, target, drawn) => {
    const out = parse(heavy(target));
    expect(out.warnings).toEqual([]);
    expect(out.nodes).toHaveLength(drawn);
  }, 20_000);

  it('spends the budget on a hidden target that is kept', () => {
    const out = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${heavy((inert) => `<g id="t" display="none">${inert}</g>`)}</svg>`, { keepHidden: true });
    expect(out.warnings).toEqual([expect.stringContaining(`more than ${USE_ELEMENT_BUDGET} elements`)]);
  }, 20_000);

  it('places a transform-origin in the stroke box each copy draws, by the stroke it takes from its <use>', () => {
    const out = parse('<defs><rect id="r" width="20" height="10" style="transform-box:stroke-box;transform-origin:0% 0%;transform:rotate(90deg)"/></defs>'
      + '<use href="#r" stroke="black" stroke-width="10"/><use href="#r" stroke="black" stroke-width="2"/><use href="#r"/>');
    // A quarter turn about (-o, -o) carries the rect's 0..10 rows to x = -2o-10..-2o.
    expect(out.nodes.map((n) => { const b = boundsOfPath((n as SvgPathNode).path); return b.x + b.width; })).toEqual([-10, -2, 0].map((x) => expect.closeTo(x)));
  });

  it('places a transform-origin in the viewport its copy is drawn in', () => {
    const out = parseSvg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><rect id="r" width="10" height="10" style="transform-origin:100% 0;transform:rotate(180deg)"/></defs>'
      + '<svg viewBox="0 0 100 100"><use href="#r"/></svg></svg>');
    const [n] = out.nodes;
    expect(boundsOfPath((n as SvgPathNode).path).x).toBeCloseTo(190);
  });

  it('takes white space and language from its <use>', () => {
    const out = parse('<defs><text id="t">a  b</text></defs><use href="#t" xml:space="preserve" xml:lang="sr"/>');
    expect(out.nodes[0]).toMatchObject({ text: 'a  b', style: { lang: 'sr' } });
  });

  /** How often parsing `body` lists the children or the descendants of the element of each id. */
  const listings = (body: string): { out: ReturnType<typeof parse>; of: (id: string) => number } => {
    const spies = [vi.spyOn(Element.prototype, 'getElementsByTagName'), vi.spyOn(Element.prototype, 'children', 'get')];
    try {
      const out = parse(body);
      const ids = spies.flatMap((spy) => spy.mock.contexts.map((el) => (el as Element).id));
      return { out, of: (id) => ids.filter((i) => i === id).length };
    } finally {
      for (const spy of spies) spy.mockRestore();
    }
  };

  it('counts what a reference draws without listing what it leaves out', () => {
    const { out, of } = listings('<defs id="unused"><rect/></defs><defs><g id="t"><defs id="library"><rect/></defs><rect width="1" height="1"/></g></defs>'
      + '<use href="#t"/>'.repeat(5));
    expect(out.nodes).toHaveLength(5);
    expect(of('library')).toBe(of('unused'));
  });

  it('refuses every reference after the budget runs out without counting what its target holds', () => {
    const { out, of } = listings(`<defs><g id="big">${'<rect/>'.repeat(USE_ELEMENT_BUDGET)}</g><g id="after"><rect/></g><g id="once"><rect/></g></defs>`
      + `<use href="#big"/><use href="#once"/>${'<use href="#after"/>'.repeat(3)}`);
    expect(out.nodes).toEqual([]);
    expect(of('after')).toBe(of('once'));
    // Parsing a budget's worth of elements takes about 2 s alone, past the default under a loaded node.
  }, 20_000);
});
