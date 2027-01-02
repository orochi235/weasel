import { describe, expect, it } from 'vitest';
import { boundsOfPath } from '@weasel-js/geom';
import { parseSvg } from '../read/parse';
import type { SvgGroupNode, SvgImageNode, SvgPathNode, SvgTextNode } from '../types';

const NS = 'xmlns="http://www.w3.org/2000/svg"';

describe('a percentage length on a shape, image, or text', () => {
  it('sizes a 100% background rect to the viewBox', () => {
    const { nodes, warnings } = parseSvg(
      `<svg ${NS} viewBox="0 0 1920 1080"><rect width="100%" height="100%" fill="#fff"/></svg>`,
    );
    expect(warnings).toEqual([]);
    expect((nodes[0] as SvgPathNode).path).toEqual({ kind: 'rect', x: 0, y: 0, width: 1920, height: 1080 });
  });

  it('falls back to the root width and height with no viewBox', () => {
    const { nodes } = parseSvg(
      `<svg ${NS} width="800" height="600"><rect x="25%" y="50%" width="50%" height="10%"/></svg>`,
    );
    expect((nodes[0] as SvgPathNode).path).toEqual({ kind: 'rect', x: 200, y: 300, width: 400, height: 60 });
  });

  it('takes a radius against the normalized diagonal', () => {
    // sqrt((300² + 400²) / 2) = 353.5534; 10% of it is 35.35534.
    const { nodes } = parseSvg(
      `<svg ${NS} viewBox="0 0 300 400"><circle cx="50%" cy="50%" r="10%"/></svg>`,
    );
    const b = boundsOfPath((nodes[0] as SvgPathNode).path);
    expect(b.x).toBeCloseTo(150 - 35.35534, 3);
    expect(b.y).toBeCloseTo(200 - 35.35534, 3);
    expect(b.width).toBeCloseTo(70.71068, 3);
  });

  it('resolves against the nearest nested svg', () => {
    const { nodes } = parseSvg(
      `<svg ${NS} viewBox="0 0 1000 1000"><svg width="200" height="100"><rect width="50%" height="50%"/></svg></svg>`,
    );
    expect((nodes[0] as SvgPathNode).path).toMatchObject({ width: 100, height: 50 });
  });

  it('resolves inside a symbol with a viewBox against that viewBox', () => {
    const { nodes } = parseSvg(
      `<svg ${NS} width="300" height="150"><symbol id="i" viewBox="0 0 24 24">`
      + '<rect width="100%" height="50%"/></symbol><use href="#i"/></svg>',
    );
    expect((nodes.flat()[0] as SvgPathNode).path).toMatchObject({ width: 24, height: 12 });
  });

  it('sizes a nested svg without width and height, or in percentages, from the viewport it sits in', () => {
    const { nodes, warnings } = parseSvg(
      `<svg ${NS} viewBox="0 0 400 100"><svg x="10"><rect width="50%" height="10"/></svg>`
      + '<svg width="50%" height="50%"><rect width="10%" height="10%"/></svg></svg>',
    );
    expect(warnings).toEqual([]);
    expect((nodes[0] as SvgPathNode).path).toMatchObject({ width: 200 });
    expect((nodes[1] as SvgPathNode).path).toMatchObject({ width: 20, height: 5 });
  });

  it('reads a nested svg sized auto as 100% of the viewport it sits in', () => {
    const { nodes, warnings } = parseSvg(
      `<svg ${NS} viewBox="0 0 200 100"><svg width="auto" height="50"><rect width="50%" height="10"/></svg></svg>`,
    );
    expect(warnings).toEqual([]);
    expect((nodes[0] as SvgPathNode).path).toMatchObject({ width: 100 });
  });

  it('reads image and text positions the same way', () => {
    const { nodes } = parseSvg(
      `<svg ${NS} viewBox="0 0 200 100"><image x="10%" y="10%" width="50%" height="50%" href="a.png"/>`
      + '<text x="50%" y="100%" font-size="10" data-weasel-width="40" data-weasel-height="12">a</text></svg>',
    );
    expect(nodes[0] as SvgImageNode).toMatchObject({ x: 20, y: 10, width: 100, height: 50 });
    expect(nodes[1] as SvgTextNode).toMatchObject({ x: 100, y: 90 });
  });

  it('places a nested svg at x and y read as lengths', () => {
    const { nodes } = parseSvg(
      `<svg ${NS} viewBox="0 0 200 100"><svg x="1in" y="50%"><rect width="10" height="10"/></svg></svg>`,
    );
    expect((nodes[0] as SvgPathNode).path).toMatchObject({ x: 96, y: 50 });
  });

  it('sizes the viewport from an em root the way the root size reads it', () => {
    const { nodes, width } = parseSvg(
      `<svg ${NS} width="10em" height="5em" font-size="20"><rect width="50%" height="100%"/></svg>`,
    );
    expect(width).toBe(200);
    expect((nodes[0] as SvgPathNode).path).toMatchObject({ width: 100, height: 100 });
  });

  it('resolves a percentage on the side a root gives, and on the side it leaves out against the default 150', () => {
    const { nodes, warnings } = parseSvg(`<svg ${NS} width="400"><rect width="50%" height="50%"/></svg>`);
    expect((nodes[0] as SvgPathNode).path).toMatchObject({ width: 200, height: 75 });
    expect(warnings).toEqual([]);
  });

  it('resolves a percentage against the replaced-element default of 300 by 150 where nothing sizes the root', () => {
    const { nodes, warnings } = parseSvg(`<svg ${NS}><rect width="50%" height="20"/></svg>`);
    expect((nodes[0] as SvgPathNode).path).toMatchObject({ width: 150, height: 20 });
    expect(warnings).toEqual([]);
  });

  it('sizes the root viewport by a width and height in its style attribute', () => {
    const { nodes, width } = parseSvg(`<svg ${NS} width="10" style="width:200px;height:100px"><rect width="50%" height="50%"/></svg>`);
    expect((nodes[0] as SvgPathNode).path).toMatchObject({ width: 100, height: 50 });
    // The document's own size stays its attribute's.
    expect(width).toBe(10);
  });

  it('reads the same root size for percentages as for media queries', () => {
    const { nodes } = parseSvg(`<svg ${NS}><style>@media (min-width: 300px) { rect { fill: #ff0000 } }</style>`
      + '<rect width="50%" height="10"/></svg>');
    expect(nodes[0]).toMatchObject({ fill: { kind: 'solid', color: '#ff0000' } });
    expect((nodes[0] as SvgPathNode).path).toMatchObject({ width: 150 });
  });
});

describe('a CSS unit on a geometry attribute', () => {
  it('converts an absolute unit at 96 per inch', () => {
    const { nodes, warnings } = parseSvg(
      `<svg ${NS}><circle r="5mm"/><rect width="1in" height="2cm"/><rect width="72pt" height="6pc"/></svg>`,
    );
    expect(boundsOfPath((nodes[0] as SvgPathNode).path).width).toBeCloseTo((10 * 96) / 25.4, 4);
    expect((nodes[1] as SvgPathNode).path).toMatchObject({ width: 96, height: (2 * 96) / 2.54 });
    expect((nodes[2] as SvgPathNode).path).toMatchObject({ width: 96, height: 96 });
    expect(warnings).toEqual([]);
  });

  it('converts an absolute unit on stroke-width, stroke-dasharray, and font-size', () => {
    const { nodes, warnings } = parseSvg(
      `<svg ${NS}><path d="M0 0h10" stroke="#000" stroke-width="1in" stroke-dasharray="1in 3pt"/>`
      + `<text x="0" y="20" font-size="12pt">Hi</text></svg>`,
    );
    expect((nodes[0] as SvgPathNode).stroke).toMatchObject({ width: 96, dash: [96, 4] });
    expect((nodes[1] as SvgTextNode).style?.fontSize).toBe(16);
    expect(warnings).toEqual([]);
  });

  it('reads a stroke-dasharray length in an unconverted unit as its number, as stroke-width does', () => {
    const { nodes, warnings } = parseSvg(
      `<svg ${NS}><g stroke-dasharray="9 9"><path d="M0 0h10" stroke="#000" stroke-width="5ch" stroke-dasharray="5ch 2cqw"/></g></svg>`,
    );
    expect(((nodes[0] as SvgGroupNode).children[0] as SvgPathNode).stroke).toMatchObject({ width: 5, dash: [5, 2] });
    expect(warnings).toHaveLength(3);
  });

  it('resolves a percentage against a root sized in an absolute unit', () => {
    const { nodes, warnings } = parseSvg(
      `<svg ${NS} width="2in" height="1in"><rect width="50%" height="100%"/></svg>`,
    );
    expect((nodes[0] as SvgPathNode).path).toMatchObject({ width: 96, height: 96 });
    expect(warnings).toEqual([]);
  });

  it('ignores a unit named for an Object.prototype member rather than reading it off the prototype', () => {
    const { nodes, warnings } = parseSvg(`<svg ${NS}><rect width="5constructor" height="4tostring"/></svg>`);
    expect(nodes).toEqual([]);
    expect(warnings).toEqual([
      '<rect width="5constructor"> is not a length; it is ignored', '<rect height="4tostring"> is not a length; it is ignored',
    ]);
  });

  it('resolves a viewport unit against the viewport media queries read', () => {
    const doc = `<svg ${NS} width="400" height="200"><rect width="50vw" height="10vh"/><rect width="10vmin" height="10vmax"/></svg>`;
    const { nodes, warnings } = parseSvg(doc);
    expect((nodes[0] as SvgPathNode).path).toMatchObject({ width: 200, height: 20 });
    expect((nodes[1] as SvgPathNode).path).toMatchObject({ width: 20, height: 40 });
    expect(warnings).toEqual([]);
    expect((parseSvg(doc, { media: { width: 1000 } }).nodes[0] as SvgPathNode).path).toMatchObject({ width: 500 });
  });

  it('takes no viewport from a root sized in viewport units', () => {
    const { width } = parseSvg(`<svg ${NS} width="100vw" height="10"><rect width="1" height="1"/></svg>`);
    expect(width).toBe(300);
  });

  it('takes px as user units, silently', () => {
    const { nodes, warnings } = parseSvg(`<svg ${NS}><rect width="30px" height="2e1"/></svg>`);
    expect((nodes[0] as SvgPathNode).path).toMatchObject({ width: 30, height: 20 });
    expect(warnings).toEqual([]);
  });
});

describe('a font-relative length', () => {
  const radius = (body: string): number => {
    const { nodes, warnings } = parseSvg(`<svg ${NS}>${body}</svg>`);
    expect(warnings).toEqual([]);
    const leaf = (n: unknown): SvgPathNode => ((n as { children?: unknown[] }).children
      ? leaf((n as { children: unknown[] }).children[0]) : n as SvgPathNode);
    return boundsOfPath(leaf(nodes[0]).path).width / 2;
  };

  it('takes an em against the 16px default', () => {
    expect(radius('<circle r="2em"/>')).toBeCloseTo(32, 6);
  });

  it('takes an em against an inherited font-size', () => {
    expect(radius('<g font-size="10"><circle r="2em"/></g>')).toBeCloseTo(20, 6);
  });

  it('takes an em against the element\'s own font-size', () => {
    expect(radius('<circle r="2em" font-size="5"/>')).toBeCloseTo(10, 6);
    expect(radius('<circle r="2em" style="font-size: 12pt"/>')).toBeCloseTo(32, 6);
  });

  it('resolves a relative font-size against the parent\'s', () => {
    expect(radius('<g font-size="10"><g font-size="2em"><circle r="1em"/></g></g>')).toBeCloseTo(20, 6);
    expect(radius('<g font-size="10"><g font-size="150%"><circle r="1em"/></g></g>')).toBeCloseTo(15, 6);
    expect(radius('<g font-size="10"><g font-size="2ex"><circle r="1em"/></g></g>')).toBeCloseTo(10, 6);
  });

  it('reads the font-size keywords', () => {
    expect(radius('<g font-size="large"><circle r="1em"/></g>')).toBeCloseTo(18, 6);
    expect(radius('<g style="font-size: X-Small"><circle r="1em"/></g>')).toBeCloseTo(10, 6);
    expect(radius('<g font-size="10"><g font-size="larger"><circle r="1em"/></g></g>')).toBeCloseTo(12, 6);
    expect(radius('<g font-size="12"><g font-size="smaller"><circle r="1em"/></g></g>')).toBeCloseTo(10, 6);
  });

  it('gives text a keyword font-size', () => {
    const text = (inner: string): SvgTextNode => {
      const { nodes, warnings } = parseSvg(`<svg ${NS} viewBox="0 0 100 100">${inner}</svg>`);
      expect(warnings).toEqual([]);
      return nodes[0] as SvgTextNode;
    };
    expect(text('<text font-size="x-large">a</text>').style!.fontSize).toBe(24);
    const nested = text('<g font-size="10"><text font-size="larger">a</text></g>') as unknown as { children: SvgTextNode[] };
    expect(nested.children[0]!.style!.fontSize).toBeCloseTo(12, 6);
  });

  it('takes an ex as half an em', () => {
    expect(radius('<g font-size="10"><circle r="3ex"/></g>')).toBeCloseTo(15, 6);
  });

  it('converts stroke-width, stroke-dasharray, and letter-spacing', () => {
    const { nodes, warnings } = parseSvg(
      `<svg ${NS} font-size="10"><path d="M0 0h10" stroke="#000" stroke-width="1ex" stroke-dasharray="1em 2ex"/>`
      + `<text x="0" y="20" letter-spacing="0.5em">Hi</text></svg>`,
    );
    expect((nodes[0] as SvgPathNode).stroke).toMatchObject({ width: 5, dash: [10, 10] });
    expect((nodes[1] as SvgTextNode).style?.letterSpacing).toBe(5);
    expect(warnings).toEqual([]);
  });

  it('inherits a stroke-width as the length it computed to where it was set', () => {
    const { nodes } = parseSvg(
      `<svg ${NS}><g font-size="10" stroke="#000" stroke-width="2em"><path d="M0 0h10" font-size="40"/></g></svg>`,
    );
    expect((nodes[0] as { children: SvgPathNode[] }).children[0].stroke).toMatchObject({ width: 20 });
  });

  it('sizes the root in ems of its own font-size', () => {
    expect(parseSvg(`<svg ${NS} width="10em" height="4ex"/>`)).toMatchObject({ width: 160, height: 32, warnings: [] });
    expect(parseSvg(`<svg ${NS} width="10em" font-size="10"/>`)).toMatchObject({ width: 100, warnings: [] });
  });

  it('sizes a text node by a relative font-size, and a run by its ratio', () => {
    const { nodes, warnings } = parseSvg(
      `<svg ${NS}><g font-size="10"><text font-size="2em" x="0" y="20">a<tspan font-size="0.5em" letter-spacing="1em">b</tspan></text></g></svg>`,
    );
    const text = (nodes[0] as { children: SvgTextNode[] }).children[0];
    expect(text.style?.fontSize).toBe(20);
    expect(text.runs?.[1]).toMatchObject({ fontScale: 0.5, letterSpacing: 10 });
    const stroked = parseSvg(
      `<svg ${NS}><text font-size="10" x="0" y="20"><tspan stroke="#000" stroke-width="1em">b</tspan></text></svg>`,
    );
    expect((stroked.nodes[0] as SvgTextNode).runs?.[0].stroke).toMatchObject({ width: 10 });
    expect(warnings).toEqual([]);
  });

  it('reads a unit it cannot convert as its number and reports it', () => {
    const { nodes, warnings } = parseSvg(`<svg ${NS}><circle r="5cqw"/></svg>`);
    expect(boundsOfPath((nodes[0] as SvgPathNode).path).width).toBeCloseTo(10, 6);
    expect(warnings).toEqual(['<circle r="5cqw"> unit "cqw" is not converted; read as 5']);
  });

  it('ignores a length whose unit CSS does not have, as it does any other unreadable length', () => {
    const { nodes, warnings } = parseSvg(`<svg ${NS}><rect width="20xp" height="5"/></svg>`);
    expect(nodes).toEqual([]);
    expect(warnings).toEqual(['<rect width="20xp"> is not a length; it is ignored']);
  });
});

describe('a length too large to hold', () => {
  it('reads as unset, as an unreadable length does, rather than as an infinity', () => {
    const { nodes } = parseSvg(`<svg ${NS}><rect width="1e400" height="5"/><rect width="2" height="1e400mm"/></svg>`);
    for (const node of nodes as SvgPathNode[]) {
      const path = node.path as { width: number; height: number };
      expect(Number.isFinite(path.width) && Number.isFinite(path.height)).toBe(true);
    }
  });

  it('drops a property length too large to hold, as one it cannot read', () => {
    const { nodes } = parseSvg(
      `<svg ${NS}><text letter-spacing="1e400" font-size="1e400">hi</text>`
      + `<path d="M0 0L9 0" stroke="#000" stroke-width="1e400" stroke-dasharray="1e400 2"/></svg>`,
    );
    const text = nodes[0] as SvgTextNode;
    expect(text.style?.letterSpacing).toBeUndefined();
    expect(Number.isFinite(text.style?.fontSize ?? 16)).toBe(true);
    const stroke = (nodes[1] as SvgPathNode).stroke!;
    expect(stroke.width).toBe(1);
    expect(stroke.dash).toBeUndefined();
  });

  it('ignores a length with junk after it, with a warning, and reads rem against a 16 px root', () => {
    const junk = parseSvg(`<svg ${NS}><rect width="10px garbage" height="5"/></svg>`);
    expect(junk.warnings.some((w) => w.includes('10px garbage'))).toBe(true);
    expect(junk.nodes.map((n) => boundsOfPath((n as SvgPathNode).path).width)).not.toContain(10);
    const rem = parseSvg(`<svg ${NS}><rect width="2rem" height="1rem"/></svg>`);
    expect(boundsOfPath((rem.nodes[0] as SvgPathNode).path)).toMatchObject({ width: 32, height: 16 });
    expect(rem.warnings).toEqual([]);
  });

  it('sets text in rem against a 16 px root, and its em lengths against that', () => {
    const { nodes } = parseSvg(`<svg ${NS}><text style="font-size: 1.5rem" stroke="#000" stroke-width="0.5em">a</text></svg>`);
    expect(nodes[0]).toMatchObject({ style: { fontSize: 24 }, stroke: { width: 12 } });
  });
});

describe('nested viewport sizes', () => {
  it.each(['-50%', '-20px'])('uses the outer width for invalid nested width %s', (width) => {
    const { nodes } = parseSvg(`<svg ${NS} viewBox="0 0 400 200"><svg width="${width}"><rect x="50%" width="1" height="1"/></svg></svg>`);
    expect((nodes[0] as SvgPathNode).path).toMatchObject({ x: 200 });
  });

  it('resolves mixed percentages and lengths against the outer viewport', () => {
    const { nodes, warnings } = parseSvg(
      `<svg ${NS} viewBox="0 0 400 200"><svg style="width:calc(100% - 20px); height:100px"><rect width="50%" height="50%"/></svg></svg>`,
    );
    expect((nodes[0] as SvgPathNode).path).toMatchObject({ width: 190, height: 50 });
    expect(warnings).toEqual([]);
  });

  it('warns once for an unconverted nested width', () => {
    const { nodes, warnings } = parseSvg(
      `<svg ${NS} viewBox="0 0 400 200"><svg width="2ch"><rect width="50%" height="10"/><rect width="25%" height="10"/></svg></svg>`,
    );
    expect(nodes.map((node) => (node as SvgPathNode).path)).toMatchObject([{ width: 200 }, { width: 100 }]);
    expect(warnings).toEqual([expect.stringContaining('width="2ch"')]);
  });
});

describe('contextual font and stroke lengths', () => {
  it('uses the same viewport font size for text and em-based geometry', () => {
    const { nodes } = parseSvg(
      `<svg ${NS} width="400" height="200"><g font-size="5vw"><text>a</text><rect width="1em" height="1"/></g></svg>`,
    );
    const [text, rect] = (nodes[0] as SvgGroupNode).children;
    expect((text as SvgTextNode).style?.fontSize).toBe(20);
    expect((rect as SvgPathNode).path).toMatchObject({ width: 20 });
  });

  it('resolves rem against the settled root font size', () => {
    const { nodes } = parseSvg(`<svg ${NS} font-size="24"><rect width="2rem" height="1"/></svg>`);
    expect((nodes[0] as SvgPathNode).path).toMatchObject({ width: 48 });
  });

  it('settles root-relative page dimensions without recalculating the root style', () => {
    const { nodes } = parseSvg(`<svg ${NS} font-size="24" width="10rem" height="50"><rect width="50%" height="1"/></svg>`);
    expect((nodes[0] as SvgPathNode).path).toMatchObject({ width: 120 });
  });

  it('resolves inherited stroke percentages in each drawing viewport', () => {
    const { nodes, warnings } = parseSvg(
      `<svg ${NS} viewBox="0 0 400 400"><g stroke="black" stroke-width="2%" stroke-dasharray="2% 1%" stroke-dashoffset="1%"><path d="M0 0h100"/><svg width="100" height="100"><path d="M0 0h50"/></svg></g></svg>`,
    );
    const [outer, inner] = (nodes[0] as SvgGroupNode).children;
    expect((outer as SvgPathNode).stroke).toMatchObject({ width: 8, dash: [8, 4], dashOffset: 4 });
    expect((inner as SvgPathNode).stroke).toMatchObject({ width: 2, dash: [2, 1], dashOffset: 1 });
    expect(warnings).toEqual([]);
  });
});
