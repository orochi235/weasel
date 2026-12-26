import { describe, it, expect } from 'vitest';
import { parseSvg, serializeSvg, type SvgNode, type SvgTextNode } from '../index';
import * as F from '../__fixtures__/fixtures';
import { roundTrip } from '../testing/roundTrip';

describe('round-trip', () => {
  it('plain text', () => {
    const { a, b, warnings } = roundTrip(F.TEXT_PLAIN_SVG);
    expect(warnings).toEqual([]);
    expect(b).toEqual(a);
  });

  it('text with styled runs (tspan)', () => {
    const { a, b, warnings } = roundTrip(F.TEXT_RUNS_SVG);
    expect(warnings).toEqual([]);
    expect(b).toEqual(a);
  });

  it('text style: font-size/family/weight/italic/align + fill round-trip', () => {
    const namespaces = { wd: 'https://weaseldraw.app/svg-ext' };
    const first = parseSvg(F.TEXT_STYLE_FULL_SVG, { namespaces });
    expect(first.warnings).toEqual([]);
    expect(first.nodes).toHaveLength(1);
    const t = first.nodes[0];
    if (t.kind !== 'text') throw new Error('expected text');
    expect(t.style?.fontSize).toBe(18);
    expect(t.style?.fontFamily).toBe('Inter, sans-serif');
    expect(t.style?.fontWeight).toBe(700);
    expect(t.style?.fontStyle).toBe('italic');
    expect(t.style?.align).toBe('center');
    expect(t.fill).toEqual({ paint: { kind: 'solid', color: '#b03030' } });
    expect(t.style?.letterSpacing).toBe(1.5);
    expect(t.style?.underline).toBe(true);
    expect(t.style?.strikethrough).toBe(true);
    // lineHeight rides on meta.wd.attrs['line-height'] — interpreted by
    // svgInterop, not by weasel-svg. From weasel-svg's perspective the
    // value is just a string in the meta bag.
    expect(t.meta?.wd?.attrs?.['line-height']).toBe('1.4');

    const out = serializeSvg(first.nodes, {
      viewBox: { x: 0, y: 0, width: 200, height: 100 },
      namespaces,
    });
    expect(out).toContain('font-size="18"');
    expect(out).toContain('font-family="Inter, sans-serif"');
    expect(out).toContain('font-weight="700"');
    expect(out).toContain('font-style="italic"');
    expect(out).toContain('text-anchor="middle"');
    expect(out).toContain('wd:line-height="1.4"');
    expect(out).toContain('fill="#b03030"');
    expect(out).toContain('letter-spacing="1.5"');
    expect(out).toContain('text-decoration="underline line-through"');
    // Legacy attribute is gone — no compat-write either.
    expect(out).not.toContain('data-weasel-line-height');

    const second = parseSvg(out, { namespaces });
    const t2 = second.nodes[0];
    if (t2.kind !== 'text') throw new Error('expected text');
    expect(t2.style).toEqual(t.style);
    expect(t2.meta?.wd?.attrs?.['line-height']).toBe('1.4');
  });

  /**
   * Text strokes used to be dropped on parse with a warning, because the
   * renderer had nothing to stroke — an SDF glyph is a sampled field, not
   * geometry. The outline tier changed that, so they now round-trip like any
   * other paint.
   */
  it('text stroke: node-level and per-run, with joins/caps/dashes', () => {
    const first = parseSvg(F.TEXT_STROKE_SVG);
    expect(first.warnings).toEqual([]);
    const t = first.nodes[0];
    if (t.kind !== 'text') throw new Error('expected text');

    expect(t.stroke).toEqual({
      paint: { kind: 'solid', color: '#c0392b' },
      width: 3,
      join: 'round',
      cap: 'round',
      miterLimit: 6,
      dash: [4, 2],
    });
    // The tspan overrides color and width and inherits the rest, as a browser
    // draws it; a run's stroke replaces the node's, so it carries all of it.
    expect(t.runs?.[1].stroke).toEqual({
      paint: { kind: 'solid', color: '#1e90ff' },
      width: 1.5,
      join: 'round',
      cap: 'round',
      miterLimit: 6,
      dash: [4, 2],
    });

    const out = serializeSvg(first.nodes, { viewBox: { x: 0, y: 0, width: 200, height: 100 } });
    expect(out).toContain('stroke="#c0392b"');
    expect(out).toContain('stroke-width="3"');
    expect(out).toContain('stroke-linejoin="round"');
    expect(out).toContain('stroke-linecap="round"');
    expect(out).toContain('stroke-miterlimit="6"');
    expect(out).toContain('stroke-dasharray="4 2"');
    expect(out).toContain('stroke="#1e90ff"');

    const second = parseSvg(out);
    const t2 = second.nodes[0];
    if (t2.kind !== 'text') throw new Error('expected text');
    expect(t2.stroke).toEqual(t.stroke);
    expect(t2.runs?.[1].stroke).toEqual(t.runs?.[1].stroke);
  });

  it('a gradient-stroked text node gets its gradient into <defs>', () => {
    // `<defs>` is written before the body, so a paint first seen while
    // emitting an element would reference an id nothing defines.
    const node: SvgNode = {
      kind: 'text',
      x: 0, y: 0, width: 100, height: 40,
      text: 'grad',
      stroke: {
        paint: {
          kind: 'linear-gradient',
          from: { x: 0, y: 0 },
          to: { x: 1, y: 0 },
          stops: [
            { offset: 0, color: '#ff0000' },
            { offset: 1, color: '#0000ff' },
          ],
        },
        width: 2,
      },
    };
    const out = serializeSvg([node], { viewBox: { x: 0, y: 0, width: 100, height: 40 } });
    const ref = /stroke="url\(#([^)]+)\)"/.exec(out);
    expect(ref).not.toBeNull();
    expect(out).toContain(`id="${ref![1]}"`);
  });

  it('text fill="none" survives as an explicit no-fill, not as black', () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100">'
      + '<text x="10" y="20" fill="none" stroke="#c0392b" stroke-width="3"'
      + ' data-weasel-width="180" data-weasel-height="40">Outline</text></svg>';
    const first = parseSvg(svg);
    const t = first.nodes[0];
    if (t.kind !== 'text') throw new Error('expected text');
    // Absent would mean the default black — the one thing outline-only text
    // must not resolve to.
    expect(t.fill).toBeNull();

    const out = serializeSvg(first.nodes, { viewBox: { x: 0, y: 0, width: 200, height: 100 } });
    expect(out).toContain('fill="none"');
    const t2 = parseSvg(out).nodes[0];
    if (t2.kind !== 'text') throw new Error('expected text');
    expect(t2.fill).toBeNull();
  });

  it('text wrap survives, and is absent when the style does not declare it', () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100">'
      + '<text x="10" y="20" data-weasel-width="60" data-weasel-height="40"'
      + ' data-weasel-wrap="true">Wrapped text</text></svg>';
    const t = parseSvg(svg).nodes[0];
    if (t.kind !== 'text') throw new Error('expected text');
    expect(t.style?.wrap).toBe(true);
    const out = serializeSvg([t], { viewBox: { x: 0, y: 0, width: 200, height: 100 } });
    expect(out).toContain('data-weasel-wrap="true"');

    const plain = parseSvg(F.TEXT_PLAIN_SVG).nodes[0];
    if (plain.kind !== 'text') throw new Error('expected text');
    expect(plain.style?.wrap).toBeUndefined();
    expect(serializeSvg([plain], { viewBox: { x: 0, y: 0, width: 200, height: 100 } }))
      .not.toContain('data-weasel-wrap');
  });

  it('justified text anchors at its start edge and reads back as justified', () => {
    const base = parseSvg(F.TEXT_PLAIN_SVG).nodes[0];
    if (base.kind !== 'text') throw new Error('expected text');
    for (const direction of ['ltr', 'rtl'] as const) {
      const node: SvgNode = {
        ...base, x: 10, width: 180, style: { ...base.style, align: 'justify', direction, wrap: true },
      };
      const out = serializeSvg([node], { viewBox: { x: 0, y: 0, width: 200, height: 100 } });
      // Every line SVG draws closes its paragraph, so `start` is all of it.
      expect(out).not.toContain('text-anchor=');
      expect(out).toContain(`x="${direction === 'ltr' ? 10 : 190}"`);
      expect(out).toContain('data-weasel-align="justify"');
      const back = parseSvg(out).nodes[0];
      if (back.kind !== 'text') throw new Error('expected text');
      expect(back.style?.align).toBe('justify');
      expect(back.style?.direction ?? 'ltr').toBe(direction);
      expect(back.x).toBeCloseTo(10);
    }
  });

  it('unstroked text emits no stroke attribute at all', () => {
    const first = parseSvg(F.TEXT_PLAIN_SVG);
    const out = serializeSvg(first.nodes, { viewBox: { x: 0, y: 0, width: 200, height: 100 } });
    expect(out).not.toContain('stroke=');
  });

  /**
   * A panel that writes one stroke field onto a node with no stroke used to
   * leave a whole stroke behind with no `paint`. The painters read that as no
   * stroke; the serializer dereferenced it and took the export down with it.
   */
  it('keeps a stroke of zero width, on a node and on a run, drawing no marker of it', () => {
    const red = { paint: { kind: 'solid' as const, color: '#ff0000' } };
    const zero = { ...red, width: 0, dash: [4, 2], markerEnd: { key: 'arrow', size: 5 } };
    const box = { kind: 'text' as const, x: 0, y: 0, width: 40, height: 20, text: 'ab' };
    const read = (node: SvgTextNode) => {
      const warnings: string[] = [];
      const xml = serializeSvg([node], { onWarn: (m) => warnings.push(m) });
      expect(warnings).toEqual([]);
      expect(xml).not.toMatch(/ marker-end=/);
      return { xml, back: parseSvg(xml).nodes[0] as SvgTextNode };
    };
    expect(read({ ...box, stroke: zero }).back.stroke).toMatchObject({ ...red, width: 0, dash: [4, 2], markerEnd: expect.anything() });
    const aligned = read({ ...box, stroke: { ...red, width: 0, align: 'inner' } });
    expect(aligned.xml.match(/<text/g)).toHaveLength(1);
    expect(aligned.back.stroke).toMatchObject({ width: 0, align: 'inner' });
    const { back } = read({ ...box, stroke: { ...red, width: 3 }, runs: [{ text: 'a' }, { text: 'b', stroke: { paint: { kind: 'solid', color: '#0000ff' }, width: 0 } }] });
    expect(back.stroke?.width).toBe(3);
    expect(back.runs?.[1].stroke).toMatchObject({ paint: { color: '#0000ff' }, width: 0 });
  });

  it('a stroke carrying no paint serializes as no stroke', () => {
    const node = parseSvg(F.TEXT_PLAIN_SVG).nodes[0];
    if (node.kind !== 'text') throw new Error('expected a text node');
    const unpainted: SvgNode = { ...node, stroke: { width: 2, cap: 'round' } };
    const out = serializeSvg([unpainted], { viewBox: { x: 0, y: 0, width: 200, height: 100 } });
    expect(out).not.toContain('stroke=');
    expect(out).not.toContain('stroke-width=');
  });
});

describe('text fill opacity', () => {
  const text = (body: string) => parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`).nodes[0];

  it('reads fill-opacity and a color\'s alpha on <text> and <tspan>', () => {
    expect(text('<text fill="red" fill-opacity="0.5">hi</text>')).toMatchObject({
      fill: { paint: { kind: 'solid', color: '#ff0000', opacity: 0.5 } },
    });
    expect(text('<text fill="rgba(255,0,0,0.5)">hi</text>')).toMatchObject({
      fill: { paint: { kind: 'solid', color: '#ff0000', opacity: 0.5 } },
    });
    expect(text('<text>a<tspan fill="blue" fill-opacity="0.5">b</tspan></text>')).toMatchObject({
      runs: [{ text: 'a' }, { text: 'b', fill: { paint: { kind: 'solid', color: '#0000ff', opacity: 0.5 } } }],
    });
  });

  it('keeps a run\'s fill opacity through serialize and parse', () => {
    const node: SvgNode = {
      kind: 'text', x: 0, y: 0, width: 40, height: 20, text: 'ab',
      runs: [{ text: 'a' }, { text: 'b', fill: { paint: { kind: 'solid', color: '#0000ff', opacity: 0.5 } } }],
    };
    expect(parseSvg(serializeSvg([node])).nodes[0]).toMatchObject({
      runs: [{ text: 'a' }, { text: 'b', fill: { paint: { kind: 'solid', color: '#0000ff', opacity: 0.5 } } }],
    });
  });
});

describe('an upright run in italic text', () => {
  it('reads and writes a tspan that sets font-style back to normal', () => {
    const node = parseSvg('<svg xmlns="http://www.w3.org/2000/svg"><text font-style="italic">a<tspan font-style="normal">b</tspan></text></svg>').nodes[0];
    expect(node).toMatchObject({ style: { fontStyle: 'italic' }, runs: [{ text: 'a' }, { text: 'b', italic: false }] });
    expect(serializeSvg([node])).toContain('font-style="normal"');
    expect(parseSvg(serializeSvg([node])).nodes[0]).toMatchObject({ runs: [{ text: 'a' }, { text: 'b', italic: false }] });
  });
});

describe("a run's opacity against the node's", () => {
  it("keeps an opaque run fill opaque under a translucent node fill", () => {
    const node: SvgNode = {
      kind: 'text', x: 0, y: 0, width: 40, height: 20, text: 'ab',
      fill: { paint: { kind: 'solid', color: '#0000ff', opacity: 0.5 } },
      runs: [{ text: 'a' }, { text: 'b', fill: { paint: { kind: 'solid', color: '#ff0000' } } }],
    } as SvgNode;
    const back = parseSvg(serializeSvg([node])).nodes[0] as { runs: { fill?: { paint: { opacity?: number } } }[] };
    expect(back.runs[1].fill?.paint.opacity ?? 1).toBe(1);
  });

  it("keeps a run stroke at opacity 1 opaque under a translucent node stroke", () => {
    const node = {
      kind: 'text', x: 0, y: 0, width: 40, height: 20, text: 'ab',
      stroke: { paint: { kind: 'solid', color: '#0000ff', opacity: 0.5 }, width: 1 },
      runs: [{ text: 'a' }, { text: 'b', stroke: { paint: { kind: 'solid', color: '#ff0000', opacity: 1 }, width: 1 } }],
    } as unknown as SvgNode;
    expect(serializeSvg([node])).toMatch(/<tspan[^>]*stroke-opacity="1"/);
  });
});

describe('text font family', () => {
  it('states the canvas default family on text that sets none, where SVG would take the user agent\'s', () => {
    const svg = serializeSvg([{ kind: 'text', x: 0, y: 0, width: 10, height: 10, text: 'a' }]);
    expect(/<text[^>]*>/.exec(svg)![0]).toContain('font-family="sans-serif"');
  });
});
