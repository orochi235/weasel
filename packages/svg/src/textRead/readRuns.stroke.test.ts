import { describe, it, expect } from 'vitest';
import type { Stroke } from '@weasel-js/paint';
import { parseSvg } from '../read/parse';
import { serializeSvg } from '../write/serialize';
import type { SvgTextNode } from '../types';

function runsOf(body: string) {
  const warnings: string[] = [];
  const parsed = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`);
  warnings.push(...parsed.warnings);
  return { runs: (parsed.nodes[0] as SvgTextNode).runs ?? [], warnings };
}

describe('a <tspan> stroke override', () => {
  it('keeps the inherited paint under a width of its own', () => {
    const { runs } = runsOf('<text stroke="red" stroke-width="1">a<tspan stroke-width="5">x</tspan></text>');
    expect(runs[1]?.stroke).toMatchObject({ width: 5, paint: { kind: 'solid', color: '#ff0000' } });
  });

  it('keeps the inherited paint under a dash of its own', () => {
    const { runs } = runsOf('<text stroke="red" stroke-width="2">a<tspan stroke-dasharray="3 1">x</tspan></text>');
    expect(runs[1]?.stroke).toMatchObject({ width: 2, dash: [3, 1] });
  });

  it('takes a stroke that paints nothing from stroke="none"', () => {
    const { runs } = runsOf('<text stroke="red" stroke-width="2">a<tspan stroke="none">x</tspan></text>');
    expect(runs[1]?.stroke).toEqual({});
  });

  it('takes no stroke of its own from stroke="inherit" or "unset"', () => {
    for (const word of ['inherit', 'unset']) {
      const { runs, warnings } = runsOf(`<text stroke="red">a<tspan stroke="${word}">x</tspan></text>`);
      expect(runs[1]?.stroke).toBeUndefined();
      expect(warnings).toEqual([]);
    }
  });
});

describe('a run stroke that replaces a fuller node stroke', () => {
  it('reads back with none of the node\'s fields, its own spelled out at their initial values', async () => {
    const { serializeSvg } = await import('../write/serialize');
    const node: SvgTextNode = {
      kind: 'text', x: 0, y: 20, width: 40, height: 14, text: 'ab',
      stroke: { paint: { kind: 'solid', color: '#ff0000', opacity: 0.5 }, width: 3, cap: 'round', join: 'round', dash: [4, 2], miterLimit: 6 },
      runs: [{ text: 'a' }, { text: 'b', stroke: { paint: { kind: 'solid', color: '#0000ff' }, width: 1 } }],
    };
    const back = parseSvg(serializeSvg([node])).nodes[0] as SvgTextNode;
    expect(back.runs?.[1]?.stroke).toEqual({
      paint: { kind: 'solid', color: '#0000ff', opacity: 1 }, width: 1, cap: 'butt', join: 'miter', miterLimit: 4,
    });
  });
});

describe('a run stroke with no markers under a node stroke that has them', () => {
  it('reads back with none', () => {
    const paint = { kind: 'solid' as const, color: '#ff0000' };
    const node: SvgTextNode = {
      kind: 'text', x: 0, y: 20, width: 40, height: 14, text: 'abc',
      stroke: { paint, width: 2, markerStart: 'circle', markerMid: 'square', markerEnd: 'arrow' },
      runs: [{ text: 'a' }, { text: 'b', stroke: { paint, width: 1 } }, { text: 'c', stroke: { paint, width: 1, markerEnd: 'arrow' } }],
    };
    const back = parseSvg(serializeSvg([node])).nodes[0] as SvgTextNode;
    expect(back.stroke).toMatchObject({ markerStart: 'circle', markerMid: 'square', markerEnd: 'arrow' });
    expect(back.runs?.map((r) => r.stroke)).toEqual([undefined, { paint, width: 1 }, { paint, width: 1, markerEnd: 'arrow' }]);
  });
});

describe('a run stroke that draws nothing under a node stroke', () => {
  it('writes its zero width, or stroke none where it has no paint, so the tspan does not take the node\'s', async () => {
    const { serializeSvg } = await import('../write/serialize');
    const nodeWith = (stroke: Stroke): SvgTextNode => ({
      kind: 'text', x: 0, y: 20, width: 40, height: 14, text: 'ab',
      stroke: { paint: { kind: 'solid', color: '#ff0000' }, width: 2 },
      runs: [{ text: 'a' }, { text: 'b', stroke }],
    });
    const runBack = (svg: string) => (parseSvg(svg).nodes[0] as SvgTextNode).runs?.[1]?.stroke;
    const zero = serializeSvg([nodeWith({ paint: { kind: 'solid', color: '#ff0000' }, width: 0 })]);
    expect(zero).toMatch(/<tspan[^>]*stroke-width="0"[^>]*>b</);
    expect(runBack(zero)).toEqual({ paint: { kind: 'solid', color: '#ff0000' }, width: 0 });
    const unpainted = serializeSvg([nodeWith({ width: 1 })]);
    expect(unpainted).toMatch(/<tspan[^>]*stroke="none"[^>]*>b</);
    expect(runBack(unpainted)).toEqual({});
  });
});

describe("a <tspan>'s user-space stroke gradient under the text's transform", () => {
  it('moves with the glyphs as the fill gradient does', () => {
    const grad = '<defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="10" y2="0">'
      + '<stop offset="0" stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient></defs>';
    const parsed = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${grad}`
      + '<text transform="translate(100 0) scale(2)">a<tspan fill="url(#g)" stroke="url(#g)">x</tspan></text></svg>');
    let n = parsed.nodes[0];
    while (n?.kind === 'group') n = n.children[0];
    const run = (n as SvgTextNode).runs![1];
    const fill = run.fill as { paint: unknown };
    expect(run.stroke?.paint).toEqual(fill.paint);
  });
});

describe('a <tspan> with a non-scaling stroke', () => {
  it('takes the text\'s stroke at a width in pixels', () => {
    const { runs } = runsOf('<text stroke="red" stroke-width="2"><tspan vector-effect="non-scaling-stroke">AB</tspan></text>');
    expect(runs[0]?.stroke).toMatchObject({ width: { px: 2 }, paint: { kind: 'solid', color: '#ff0000' } });
  });

  it("does not take the text's pixels, or an outer tspan's, since vector-effect does not inherit", () => {
    const PIN = 'vector-effect="non-scaling-stroke"';
    const widths = (xml: string) => runsOf(xml).runs.map((r) => r.stroke?.width);
    expect(widths(`<text stroke="red" stroke-width="2" ${PIN}>A<tspan>B</tspan><tspan ${PIN}>C</tspan><a>D</a></text>`)).toEqual([undefined, 2, undefined, 2]);
    expect(widths(`<text><tspan stroke="red" stroke-width="2" ${PIN}>A<tspan>B</tspan></tspan></text>`)).toEqual([{ px: 2 }, 2]);
    expect(widths(`<text stroke="red" stroke-width="2" ${PIN}>A<tspan opacity="0.5">B</tspan></text>`)).toEqual([undefined, 2]);
  });

  it.each([['one run', undefined], ['styled runs', [{ text: 'one\ntwo ' }, { text: 'bold\nend', bold: true }]]])('comes back pinned on every line of what weasel writes, over %s', (_, runs) => {
    const node: SvgTextNode = {
      kind: 'text', x: 0, y: 0, width: 80, height: 60, text: 'one\ntwo bold\nend', style: { fontSize: 10 },
      stroke: { paint: { kind: 'solid', color: '#ff0000' }, width: { px: 2 } }, ...(runs ? { runs } : {}),
    };
    const xml = serializeSvg([node]);
    expect(xml.match(/<tspan(?![^>]*vector-effect)[^>]*>[^<]/g)).toBeNull();
    const [back] = parseSvg(xml).nodes as SvgTextNode[];
    expect(back!.stroke?.width).toEqual({ px: 2 });
    expect((back!.runs ?? []).filter((r) => r.stroke !== undefined)).toEqual([]);
  });

  it('takes no stroke where nothing strokes it', () => {
    const { runs } = runsOf('<text>A<tspan vector-effect="non-scaling-stroke" font-weight="bold">B</tspan></text>');
    expect(runs[1]?.stroke).toBeUndefined();
  });
});

it('takes the held paint transform from a retained paint', () => {
  const stops = '<stop offset="0" stop-color="red"/><stop offset="1" stop-color="blue"/>';
  const body = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:wzl="urn:weasel-js:svg">
    <defs>
      <linearGradient id="hidden" gradientUnits="userSpaceOnUse" wzl:held="true" gradientTransform="translate(10 0)">${stops}</linearGradient>
      <radialGradient id="visible" gradientUnits="userSpaceOnUse" wzl:held="true" gradientTransform="scale(2 3)">${stops}</radialGradient>
    </defs>
    <text><tspan visibility="hidden" fill="url(#hidden)">A</tspan><tspan fill="url(#visible)">B</tspan></text>
  </svg>`;
  const { nodes, warnings } = parseSvg(body);
  expect(warnings).toEqual([]);
  expect(nodes[0]).toMatchObject({ held: [2, 0, 0, 3, 0, 0] });
});
