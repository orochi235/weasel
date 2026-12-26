import { describe, it, expect } from 'vitest';
import { parseSvg, serializeSvg, type SvgNode } from '../index';
import { registerBidi, resolveAlign } from '@weasel-js/text';

describe('text direction', () => {
  const VIEW = { viewBox: { x: 0, y: 0, width: 200, height: 100 } };
  const ser = (style: Record<string, unknown>) => serializeSvg(
    [{ id: 't1', kind: 'text', x: 0, y: 0, width: 100, height: 20, text: 'AB', style }] as unknown as SvgNode[],
    VIEW,
  );

  it('writes direction="rtl" and keeps a reading-order start relative', () => {
    const out = ser({ align: 'start', direction: 'rtl' });
    expect(out).toContain('direction="rtl"');
    // SVG's text-anchor is reading-order relative too, so a reading-order
    // start stays `start` there rather than becoming the absolute edge.
    expect(out).not.toContain('text-anchor="end"');
  });

  it('writes no direction for ltr', () => {
    expect(ser({ align: 'left' })).not.toContain('direction=');
  });

  it('round-trips an rtl alignment to the same rendered edge', () => {
    const out = ser({ align: 'start', direction: 'rtl' });
    const back = parseSvg(out).nodes[0] as { style?: Record<string, unknown> };
    expect(back.style?.direction).toBe('rtl');
    expect(resolveAlign(back.style?.align as never, 'rtl')).toBe('right');
  });
});

describe('text with no stated direction', () => {
  const VIEW = { viewBox: { x: 0, y: 0, width: 200, height: 100 } };
  /** Stands in for a bidi engine that reads every paragraph right to left. */
  const RTL_ENGINE = {
    analyze: () => null,
    reorder: (_a: unknown, start: number, end: number) => ({
      order: Array.from({ length: end - start }, (_, i) => end - 1 - i),
      levels: new Uint8Array(end - start).fill(1),
    }),
    mirror: () => null,
    paragraphLevel: () => 1,
  };
  const ser = (style: Record<string, unknown>) => serializeSvg(
    [{ id: 't1', kind: 'text', x: 0, y: 0, width: 100, height: 20, text: 'AB', style }] as unknown as SvgNode[],
    VIEW,
  );

  it('writes the direction its text reads in, and anchors `start` at that edge', () => {
    const unregister = registerBidi(RTL_ENGINE);
    try {
      const out = ser({ align: 'start' });
      expect(out).toContain('direction="rtl"');
      expect(out).toContain('x="100"');
      expect(out).not.toContain('text-anchor=');
    } finally {
      unregister();
    }
  });

  it('writes a stated ltr, which would otherwise read back as the text\'s own', () => {
    const out = ser({ align: 'left', direction: 'ltr' });
    expect(out).toContain('direction="ltr"');
    const back = parseSvg(out).nodes[0] as { style?: Record<string, unknown> };
    expect(back.style?.direction).toBe('ltr');
    expect(parseSvg(ser({ align: 'left' })).nodes[0]).not.toHaveProperty('style.direction');
  });

  it('reads another writer\'s text with no direction as ltr, which is what SVG means by it', () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 20">
      <text x="0" y="10">hi</text>
    </svg>`;
    const t = parseSvg(svg).nodes[0];
    if (t.kind !== 'text') throw new Error('expected text');
    expect(t.style?.direction).toBe('ltr');
  });

  it('reads left to right with no engine registered', () => {
    const out = ser({ align: 'start' });
    expect(out).not.toContain('direction=');
    expect(out).toContain('x="0"');
  });
});

describe('text vertical alignment', () => {
  const VIEW = { viewBox: { x: 0, y: 0, width: 200, height: 100 } };
  const text = (verticalAlign?: 'top' | 'center' | 'bottom'): SvgNode => ({
    kind: 'text', x: 10, y: 20, width: 100, height: 60, text: 'Mid',
    ...(verticalAlign ? { verticalAlign } : {}),
  });

  it.each(['center', 'bottom'] as const)('round-trips %s', (va) => {
    const out = serializeSvg([text(va)], VIEW);
    expect(out).toContain(`data-weasel-vertical-align="${va}"`);
    const back = parseSvg(out).nodes[0];
    if (back.kind !== 'text') throw new Error('expected text');
    expect(back.verticalAlign).toBe(va);
    expect(back.y).toBe(20);
  });

  it('writes nothing for top or an absent alignment, and reads either back as absent', () => {
    for (const node of [text('top'), text()]) {
      const out = serializeSvg([node], VIEW);
      expect(out).not.toContain('data-weasel-vertical-align');
      const back = parseSvg(out).nodes[0];
      if (back.kind !== 'text') throw new Error('expected text');
      expect(back.verticalAlign).toBeUndefined();
    }
  });
});

describe('auto-direction text whose paragraphs read in different directions', () => {
  const VIEW = { viewBox: { x: 0, y: 0, width: 200, height: 100 } };
  const hebrew = (cp: number): boolean => cp >= 0x0590 && cp <= 0x05ff;
  /** Stands in for a bidi engine that reads a paragraph right to left where it holds Hebrew. */
  const ENGINE = {
    analyze: (cps: readonly number[]) => ({ cps }),
    reorder: (_a: unknown, start: number, end: number) => ({
      order: Array.from({ length: end - start }, (_, i) => start + i),
      levels: new Uint8Array(end - start),
    }),
    mirror: () => null,
    paragraphLevel: (a: { cps: readonly number[] }) => (a.cps.some(hebrew) ? 1 : 0),
  };

  it('anchors each paragraph at the edge its own direction puts its start', () => {
    const unregister = registerBidi(ENGINE as never);
    try {
      const out = serializeSvg(
        [{ kind: 'text', x: 0, y: 0, width: 100, height: 40, text: 'AB\nאב', style: { align: 'start' } }] as unknown as SvgNode[],
        VIEW,
      );
      expect(/<text[^>]*>/.exec(out)![0]).not.toContain('direction=');
      expect(out).toMatch(/<tspan x="100" dy="[\d.]+" direction="rtl" text-anchor="start">אב<\/tspan>/);
      expect(out).toMatch(/<text x="0"/);
    } finally {
      unregister();
    }
  });

  const flip = (text: string): string => (/[\u0590-\u05ff]/.test(text) ? 'CD' : 'גד') + text.slice(text.indexOf('\n'));
  const node = (text: string, align?: string): SvgNode =>
    ({ kind: 'text', x: 0, y: 0, width: 100, height: 40, text, ...(align ? { style: { align } } : {}) }) as unknown as SvgNode;

  describe.each([['RTL-first', 'אב\nAB'], ['LTR-first', 'AB\nאב']])('%s', (_, text) => {
    it.each([undefined, 'left', 'start', 'center', 'end'])('keeps the direction auto and align %s through two round trips', (align) => {
      const unregister = registerBidi(ENGINE as never);
      try {
        const out = serializeSvg([node(text, align)], VIEW);
        const back = parseSvg(out).nodes[0] as { x: number; style?: { direction?: string; align?: string } };
        expect(back.x).toBeCloseTo(0, 6);
        expect(back.style?.direction).toBeUndefined();
        for (const dir of ['ltr', 'rtl'] as const) {
          expect(resolveAlign((back.style?.align ?? 'left') as never, dir)).toBe(resolveAlign((align ?? 'left') as never, dir));
        }
        expect(serializeSvg([back as SvgNode], VIEW)).toBe(out);
        // The first paragraph edited to read the other way lays out as it would have from the original.
        const edited = (n: SvgNode): string => serializeSvg([{ ...n, text: flip(text) } as SvgNode], VIEW);
        expect(edited(back as SvgNode)).toBe(edited(node(text, align)));
      } finally {
        unregister();
      }
    });
  });

  it('places the box where the written direction put it with no engine registered on read', () => {
    const unregister = registerBidi(ENGINE as never);
    const out = serializeSvg([node('אב\nAB', 'start')], VIEW);
    unregister();
    const back = parseSvg(out).nodes[0] as { x: number; style?: { direction?: string; align?: string } };
    expect(back.x).toBeCloseTo(0, 6);
    expect(back.style).toMatchObject({ align: 'start' });
    expect(back.style?.direction).toBeUndefined();
  });

  it('reads a stated direction back as stated', () => {
    const unregister = registerBidi(ENGINE as never);
    try {
      for (const direction of ['ltr', 'rtl']) {
        const out = serializeSvg([{ ...node('אב\nAB', 'start'), style: { align: 'start', direction } } as unknown as SvgNode], VIEW);
        expect(out).not.toContain('data-weasel-direction');
        expect((parseSvg(out).nodes[0] as { style?: { direction?: string } }).style?.direction).toBe(direction);
      }
    } finally {
      unregister();
    }
  });
});
