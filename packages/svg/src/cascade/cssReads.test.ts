import { describe, expect, it } from 'vitest';
import { boundsOfPath } from '@weasel-js/geom';
import { parseSvg } from '../read/parse';
import type { SvgGroupNode, SvgNode, SvgPathNode, SvgTextNode } from '../types';

const NS = 'xmlns="http://www.w3.org/2000/svg"';
const read = (body: string, root = '') => parseSvg(`<svg ${NS} viewBox="0 0 100 100"${root}>${body}</svg>`);
const only = <N extends SvgNode>(body: string): N => {
  const { nodes, warnings } = read(body);
  expect(warnings).toEqual([]);
  expect(nodes).toHaveLength(1);
  return nodes[0] as N;
};
const boxOfFirst = (body: string) => boundsOfPath((only<SvgGroupNode>(body).children[0] as SvgPathNode).path);
const boxOf = (body: string) => boundsOfPath(only<SvgPathNode>(body).path);

describe('a shape sized and placed in CSS', () => {
  it('reads geometry from a style attribute and a stylesheet, over the attribute', () => {
    expect(boxOf('<rect width="5" height="10" style="width:20px;x:3px"/>')).toMatchObject({ x: 3, y: 0, width: 20, height: 10 });
    expect(boxOf('<style>circle{r:4px;cx:10px}</style><circle r="1" cy="5"/>')).toMatchObject({ x: 6, y: 1, width: 8, height: 8 });
    expect(boxOf('<path d="M0 0H1V1Z" style="d:path(\'M0 0H6V7Z\')"/>')).toMatchObject({ width: 6, height: 7 });
  });

  it.each([
    ['width: 40px; width: 5', { width: 40 }], ['width: 40px; width: bogus', { width: 40 }], ['width: 40px; width: -5px', { width: 40 }],
    ['x: 7px; x: 1e1', { x: 7 }], ['x: 7px; x: auto', { x: 7 }], ['x: 7px; x: -2px', { x: -2 }],
    ['transform: translate(3px); transform: left', { x: 3 }],
  ])('keeps the last declaration CSS takes of %s', (style, box) => {
    const { nodes } = read(`<rect width="10" height="10" style="${style}"/>`);
    expect(boundsOfPath((nodes[0] as SvgPathNode).path)).toMatchObject(box);
  });

  it('rolls the attribute back under revert, and keeps it under revert-layer', () => {
    const rect = (css: string, style = '') => boxOf(`<style>${css}</style><rect x="5" transform="translate(20)" width="5" height="10" style="${style}"/>`);
    expect(rect('', 'x:revert')).toMatchObject({ x: 20 });
    expect(rect('', 'transform:revert')).toMatchObject({ x: 5 });
    expect(rect('', 'x:9px;x:revert-layer;transform:revert-layer')).toMatchObject({ x: 25 });
    expect(rect('@layer a { rect { x: revert; transform: revert } } @layer b { rect { x: 9px; x: revert-layer; transform: revert-layer } }')).toMatchObject({ x: 0 });
  });

  it('takes its parent\'s value under inherit', () => {
    const shape = (g: string, own: string) => boxOfFirst(`<g ${g}><rect x="3" width="5" height="10" ${own}/></g>`);
    expect(shape('style="x: 40px"', 'style="x: inherit"')).toMatchObject({ x: 40 });
    expect(shape('style="x: 2em" font-size="20"', 'font-size="5" style="x: inherit"')).toMatchObject({ x: 40 });
    expect(shape('style="x: 10%"', 'style="x: inherit"')).toMatchObject({ x: 10 });
    expect(shape('', 'style="x: inherit"')).toMatchObject({ x: 0 });
    expect(shape('style="transform: translate(4px)"', 'style="transform: inherit"')).toMatchObject({ x: 11 });
  });

  it('reads a transform, about its origin, in place of the attribute', () => {
    expect(boxOf('<rect width="5" height="10" transform="translate(50)" style="transform:translate(20px, 1px)"/>')).toMatchObject({ x: 20, y: 1 });
    expect(boxOf('<rect width="10" height="10" style="transform:scale(2);transform-origin:10px 10px"/>')).toMatchObject({ x: -10, y: -10, width: 20 });
    expect(boxOf('<rect width="10" height="10" transform="scale(2)" style="transform-origin:10px 10px"/>')).toMatchObject({ x: -10, y: -10, width: 20 });
    const g = only<Extract<SvgNode, { kind: 'group' }>>('<g style="transform:translateX(7px)"><rect width="5" height="5"/></g>');
    expect(boundsOfPath((g.children[0] as SvgPathNode).path)).toMatchObject({ x: 7 });
  });

  it('measures a transform-box as the element is drawn', () => {
    const placed = (body: string, root = '') => {
      const n = parseSvg(`<svg ${NS}${root || ' viewBox="0 0 100 100"'}>${body}</svg>`).nodes[0];
      return n.kind === 'group' ? n.children.map((c) => boundsOfPath((c as SvgPathNode).path).x) : n.kind === 'path' ? [boundsOfPath(n.path).x] : n.kind === 'image' ? [n.x] : [];
    };
    const turned = 'style="transform-box:fill-box;transform-origin:center;transform:rotate(180deg)"';
    expect(placed('<image href="a.png" width="50%" height="50px" style="transform-box:fill-box;transform:translateX(50%)"/>')).toEqual([25]);
    expect(placed(`<switch ${turned}><rect width="20" height="20"/><rect width="200" height="200"/></switch>`)).toEqual([expect.closeTo(0)]);
    // The box is 0..40, the nested viewport's rect in it at 10.
    expect(placed(`<g ${turned}><rect width="20" height="20"/><rect width="200" height="20" display="none"/><svg x="10"><rect width="30" height="20"/></svg></g>`))
      .toEqual([expect.closeTo(20), expect.closeTo(0)]);
    const stroked = (width: string) => placed(`<rect width="20" height="20" font-size="20px" stroke="red" stroke-width="${width}" style="transform-box:stroke-box;transform-origin:left;transform:scale(2)"/>`);
    expect([stroked('4px'), stroked('1em'), stroked('1in')]).toEqual([[2], [10], [48]]);
    expect(placed('<rect width="20" height="20" style="transform-origin:right;transform:scale(2)"/>', ' width="1in" height="50px"')).toEqual([-96]);
  });

  it('says so where the transform is not one it reads', () => {
    expect(read('<rect width="5" height="5" style="transform:perspective(3px)"/>').warnings).toEqual([
      'the CSS transform "perspective(3px)" is not one this reader reads; what it moves is drawn unmoved',
    ]);
  });
});

describe('shorthands and longhands', () => {
  const text = (css: string) => only<SvgTextNode>(`<text y="10" style="${css}">Hi</text>`).style;

  it('reads the font shorthand, which resets what it leaves out', () => {
    expect(text('font:italic bold 12px/1.5 Arial, sans-serif')).toMatchObject({ fontStyle: 'italic', fontWeight: 'bold', fontSize: 12, fontFamily: 'Arial, sans-serif' });
    expect(text('font-weight:bold;font:small-caps 12px Arial')).toMatchObject({ fontWeight: 'normal', fontVariantCaps: 'small-caps' });
  });

  it.each([
    'italic oblique 24px monospace', 'bold 700 24px monospace', 'condensed expanded 24px monospace',
    'small-caps small-caps 24px monospace', 'normal normal normal normal normal 24px monospace', '24px/ monospace',
    '24px/bad monospace', '24px/-1 monospace', '24 monospace', '1.5e3 24px monospace',
  ])('drops the font shorthand %s', (font) => {
    const { nodes, warnings } = read(`<text y="10" style="font:italic 18px serif;font:${font}">Hi</text>`);
    expect(warnings).toEqual([expect.stringContaining('not a valid font')]);
    expect((nodes[0] as SvgTextNode).style).toMatchObject({ fontStyle: 'italic', fontSize: 18, fontFamily: 'serif' });
  });

  it('reads a font shorthand\'s family as written', () => {
    const font = (value: string) => (read(`<text y="10" style="font:${value}">Hi</text>`).nodes[0] as SvgTextNode).style;
    expect(font("italic  16px   'Workshop  Sans',  serif")).toMatchObject({ fontStyle: 'italic', fontSize: 16, fontFamily: "'Workshop  Sans',  serif" });
    expect(font("16px / 1.5 'A / B'")).toMatchObject({ fontSize: 16, fontFamily: "'A / B'" });
    expect(font('normal normal normal normal 24px monospace')).toMatchObject({ fontSize: 24 });
    expect(font('oblique 12deg bold 24px monospace')).toMatchObject({ fontSize: 24, fontWeight: 'bold' });
  });

  it('takes any number the longhands take in a font shorthand', () => {
    expect(text('font:1.6e1px sans-serif')).toMatchObject({ fontSize: 16, fontFamily: 'sans-serif' });
    expect(text('font:.5e3 16px/1.2e0 Arial')).toMatchObject({ fontSize: 16, fontWeight: 500, fontFamily: 'Arial' });
    expect(text('font:calc(100 * 5) calc(1em + 2px)/calc(1 + 1) Arial')).toMatchObject({ fontFamily: 'Arial' });
  });

  it('passes over a line-height CSS rejects', () => {
    const warned = (v: string) => read(`<text y="10" style="line-height:${v}">Hi</text>`).warnings;
    for (const v of ['bad', '-1', '20xp']) expect(warned(v), v).toEqual([expect.stringContaining('not a valid line-height')]);
    for (const v of ['normal', '1.25', '125%', '1.2em', 'calc(1em + 2px)', 'inherit']) expect(warned(v), v).toEqual([]);
  });

  it('reads the marker shorthand', () => {
    const { nodes } = read('<line x2="10" stroke="red" style="marker:url(#arrow)"/>');
    expect((nodes[0] as SvgPathNode).stroke).toMatchObject({ markerStart: 'arrow', markerMid: 'arrow', markerEnd: 'arrow' });
  });

  it('reads font-variant-caps and text-decoration-line', () => {
    expect(text('font-variant-caps:small-caps')).toMatchObject({ fontVariantCaps: 'small-caps' });
    expect(text('text-decoration-line:underline')).toMatchObject({ underline: true });
  });

  it('reports the look of a decoration line once, wherever it is set, and not one a later shorthand resets', () => {
    const LOST = [expect.stringMatching(/style, color and thickness are not read/)];
    const said = (body: string) => read(body).warnings;
    const styled = (css: string, inner = 'Hi') => `<text y="10" style="${css}">${inner}</text>`;
    expect(said(styled('text-decoration-style:wavy;text-decoration:underline'))).toEqual([]);
    expect(said(styled('text-decoration:underline wavy red'))).toEqual(LOST);
    expect(said('<text y="10" text-decoration="underline wavy">Hi</text>')).toEqual(LOST);
    expect(said(`<g style="text-decoration:underline wavy">${styled('', 'a<tspan>b</tspan>')}</g>`)).toEqual(LOST);
    expect(said(`<g style="text-decoration:underline wavy">${styled('text-decoration:overline')}</g>`)).toEqual([]);
    expect(said(`<g style="text-decoration-style:wavy">${styled('text-decoration:underline')}</g>`)).toEqual([]);
    expect(said('<g style="text-decoration:underline wavy"><rect width="5" height="5"/></g>')).toEqual([]);
  });

  it('keeps the spaces white-space keeps, and the tab stops tab-size sets', () => {
    expect(only<SvgTextNode>('<text y="9" style="white-space:pre">a  b </text>').text).toBe('a  b ');
    expect(only<SvgTextNode>('<text y="9" xml:space="preserve" style="white-space:normal">a  b </text>').text).toBe('a b');
    const under = (own: string) => {
      const g = only<SvgNode>(`<g style="white-space:pre"><text y="9" ${own}>a  b</text></g>`);
      return g.kind === 'group' && g.children[0]?.kind === 'text' ? g.children[0].text : g.kind === 'text' ? g.text : null;
    };
    expect(under('style="white-space:initial"')).toBe('a b');
    expect(under('style="white-space:initial" xml:space="preserve"')).toBe('a b');
    expect(under('style="white-space:inherit" xml:space="default"')).toBe('a  b');
    expect(under('style="white-space:unset" xml:space="default"')).toBe('a  b');
    expect(text('tab-size:4')).toMatchObject({ tabSize: 4 });
  });
});

describe('the white-space shorthand', () => {
  const textOf = (own: string, around = '') => parseSvg(
    `<svg xmlns="http://www.w3.org/2000/svg"><g style="${around}"><text y="9" style="${own}">a  b</text></g></svg>`,
  );
  const read = (own: string, around?: string): string => {
    const g = textOf(own, around).nodes[0] as SvgGroupNode;
    return (g.children[0] as SvgTextNode).text;
  };

  it('is read as a collapse word and a wrap word, in either order', () => {
    for (const v of ['preserve nowrap', 'NOWRAP  preserve', 'break-spaces wrap', 'preserve-spaces']) expect(read(`white-space:${v}`), v).toBe('a  b');
    for (const v of ['collapse wrap', 'nowrap', 'preserve-breaks nowrap']) expect(read(`white-space:${v}`), v).toBe('a b');
    expect(read('', 'white-space:preserve nowrap')).toBe('a  b');
  });

  it('is ignored where CSS rejects it', () => {
    for (const v of ['pre nowrap', 'preserve preserve', 'wrap nowrap']) {
      expect(read(`white-space:${v}`), v).toBe('a b');
      expect(read(`white-space:${v}`, 'white-space:pre'), v).toBe('a  b');
    }
  });

  it('says what it does not keep apart', () => {
    expect(textOf('white-space:preserve-breaks nowrap').warnings).toEqual([expect.stringMatching(/line breaks fold to spaces/)]);
    expect(textOf('white-space:preserve-spaces').warnings).toEqual([expect.stringMatching(/line breaks and tabs are kept/)]);
  });
});

describe('white-space and lang on a text a <use> draws', () => {
  const texts = (body: string): SvgTextNode[] => {
    const out: SvgTextNode[] = [];
    const walk = (list: SvgNode[]) => list.forEach((n) => (n.kind === 'group' ? walk(n.children) : n.kind === 'text' && out.push(n)));
    walk(read(body).nodes);
    return out;
  };
  const DEFS = '<defs xml:space="preserve" lang="en"><text id="t" y="9" style="text-transform:uppercase">a  i</text></defs>';

  it('reads each copy under its own <use>, never the original\'s <defs>, directly, through a symbol, and nested', () => {
    const symbol = '<defs><symbol id="s"><text y="9">a  i</text></symbol></defs>';
    expect(texts(`${DEFS}<use href="#t" style="white-space:pre" xml:lang="tr"/><use href="#t"/>`)
      .map((t) => [t.text, t.style?.lang])).toEqual([['a  i', 'tr'], ['a i', undefined]]);
    expect(texts(`${symbol}<use href="#s" xml:space="preserve" lang="tr"/>`).map((t) => [t.text, t.style?.lang]))
      .toEqual([['a  i', 'tr']]);
    expect(texts(`${DEFS}<g id="u"><use href="#t"/></g><use href="#u" style="white-space:pre" lang="az"/>`)
      .map((t) => [t.text, t.style?.lang])).toEqual([['a i', undefined], ['a  i', 'az']]);
  });
});

describe('a clip and a path length', () => {
  const CLIP = '<clipPath id="k"><rect width="4" height="4"/></clipPath>';

  it('clips what a symbol and a nested svg draw', () => {
    for (const body of [
      '<symbol id="s" clip-path="url(#k)"><rect width="9" height="9"/></symbol><use href="#s"/>',
      '<svg x="2" clip-path="url(#k)"><rect width="9" height="9"/></svg>',
    ]) expect(only<Extract<SvgNode, { kind: 'group' }>>(CLIP + body).clip, body).toBeDefined();
  });

  it('leaves dashes in user units where pathLength is no number, and strokes solid where it is 0', () => {
    const dashAt = (length: string) => only<SvgPathNode>(`<path d="M0 0H100" pathLength="${length}" stroke="red" stroke-dasharray="1 2"/>`).stroke?.dash;
    expect(['', ' ', '0x10', '10px', '-5'].map(dashAt)).toEqual(new Array(5).fill([1, 2]));
    expect(dashAt(' 0 ')).toBeUndefined();
  });

  it('measures dashes by the length the path states', () => {
    const { stroke } = only<SvgPathNode>('<path d="M0 0H100" pathLength="10" stroke="red" stroke-dasharray="1 2" stroke-dashoffset="3"/>');
    expect(stroke).toMatchObject({ dash: [10, 20], dashOffset: 30 });
  });
});

describe('what an editor keeps in a file and never draws', () => {
  it('passes over its own elements in defs, and a filter nothing uses', () => {
    expect(read('<defs><ink:effect xmlns:ink="urn:ink"/><filter id="f"/><mask id="m"/></defs><rect width="5" height="5"/>').warnings).toEqual([]);
  });

  it('says one thing once, however many elements it is true of', () => {
    expect(read('<rect width="5" height="5" style="filter:url(#f)"/>'.repeat(50)).warnings).toHaveLength(1);
    expect(read('<foreignObject/>'.repeat(50)).warnings).toHaveLength(1);
  });
});
