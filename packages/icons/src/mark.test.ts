import { describe, expect, it } from 'vitest';
import { markLayers } from './mark';
import { pathPoints } from './markHull';

type Pt = readonly [number, number];

/** The cut's one hull path, as its polygon and the band its stroke adds either side of it. */
function hullOf(body: string): { poly: Pt[]; band: number } {
  const d = /<path d="M([^"]+)Z"/.exec(body)?.[1];
  const band = Number(/stroke-width="([^"]+)"/.exec(body)?.[1]) / 2;
  expect(d, body).toBeDefined();
  return { poly: d!.split('L').map((p) => p.split(' ').map(Number) as unknown as Pt), band };
}

/** Whether `p` lies inside the cut: in the hull, or within the band of its edge. */
function inCut({ poly, band }: { poly: Pt[]; band: number }, p: Pt): boolean {
  const edges = poly.map((a, i) => [a, poly[(i + 1) % poly.length]!] as const);
  const inside = edges.every(([a, b]) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) >= 0)
    || edges.every(([a, b]) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) <= 0);
  const near = edges.some(([a, b]) => {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy) <= band + 1e-6;
  });
  return inside || near;
}

const DOLLAR = '<path d="M15 4H7.75a2.75 2.75 0 0 0 0 5.5h4.5a2.75 2.75 0 0 1 0 5.5H5"/><path d="M10 1.5v16"/>';

describe('markLayers', () => {
  it('cuts the hull of the mark\'s ink grown by the band, so a notch between its parts is cleared too', () => {
    const cut = hullOf(markLayers(DOLLAR).cut.body);
    // In the notch between the bar's top and the S's upper end, further than the band from either.
    expect(inCut(cut, [14.42, -1.09])).toBe(true);
    // Past the band beyond the ink: the stroke reaches 1.5 out at the slot's scale, the band 3 more.
    expect(inCut(cut, [10, 1.5 - 4.4])).toBe(true);
    expect(inCut(cut, [10, 1.5 - 4.6])).toBe(false);
    expect(inCut(cut, [19.4, 4])).toBe(true);
    expect(inCut(cut, [19.6, 4])).toBe(false);
  });

  it('grows a stroked part by half the slot\'s stroke and a part drawn without one by nothing', () => {
    const filled = hullOf(markLayers('<rect x="0" y="0" width="4" height="4" fill="currentColor" stroke="none"/>').cut.body);
    const stroked = hullOf(markLayers('<rect x="0" y="0" width="4" height="4" fill="currentColor"/>').cut.body);
    const xs = (h: { poly: Pt[] }) => h.poly.map((p) => p[0]);
    expect(Math.min(...xs(filled))).toBeCloseTo(0, 6);
    expect(Math.max(...xs(filled))).toBeCloseTo(4, 6);
    // The round pen is a polygon drawn about its circle, so it reaches the stroke's edge and a hair past it.
    expect(Math.min(...xs(stroked))).toBeLessThanOrEqual(-1.5);
    expect(Math.min(...xs(stroked))).toBeGreaterThan(-1.51);
    expect(filled.band).toBe(3);
  });

  it('draws the cut as one path stroked by the band alone, over the group\'s fill', () => {
    const { cut } = markLayers('<path d="M3.5 10h13M10 3.5v13"/>');
    expect(cut.body.match(/<path/g)).toHaveLength(1);
    expect(cut.body).toContain('stroke-width="6"');
    expect(cut.attrs).toContain('fill="currentColor"');
  });

  it('reads arc flags written without a separator', () => {
    expect(pathPoints('M0 0a2 2 0 014 0')).toEqual(pathPoints('M0 0a2 2 0 0 1 4 0'));
    expect(pathPoints('M0 0a2 2 0 014 0')!.some(([, y]) => y < -1.9)).toBe(true);
  });

  describe('a mark the hull cannot read', () => {
    // A transform moves what the hull would read from the attributes, so the cut falls back to the outline.
    const moved = (body: string) => `<g transform="translate(1 1)">${body}</g>`;

    it('falls back to the outline for a transform, a nested svg, or text', () => {
      for (const body of [moved('<path d="M0 0h4"/>'), '<svg><path d="M0 0h4"/></svg>', '<text>$</text>']) {
        expect(markLayers(body).cut.body, body).not.toContain('stroke-linejoin');
      }
    });

    it('gives a part drawn without a stroke exactly one stroke-width in the cut, the band', () => {
      const { cut } = markLayers(moved('<path stroke-width="1" stroke="none" d="M0 0h4"/>'));
      expect(cut.body.match(/stroke-width=/g)).toHaveLength(1);
      expect(cut.body).toBe(moved('<path stroke-width="6" d="M0 0h4"/>'));
    });

    it('fills a part drawn with fill="none" in the cut, so the cut clears its interior', () => {
      const { cut, mark } = markLayers(moved('<circle cx="10" cy="10" r="6" fill="none"/>'));
      expect(cut.body).toBe(moved('<circle cx="10" cy="10" r="6"/>'));
      expect(mark.body).toBe(moved('<circle cx="10" cy="10" r="6" fill="none"/>'));
    });

    it('reads a part\'s attributes in either quote and any spacing, cutting the same silhouette', () => {
      const attrsOf = (body: string) => Object.fromEntries([...body.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map((a) => [a[1], a[2] ?? a[3]]));
      const spellings = [
        '<path fill="none" stroke="none" stroke-width="1" fill-rule="evenodd" d="M0 0h4"/>',
        "<path fill='none' stroke='none' stroke-width='1' fill-rule='evenodd' d='M0 0h4'/>",
        '<path\n  fill = "none"\tstroke= \'none\'  stroke-width ="1" fill-rule=\'evenodd\' d="M0 0h4"/>',
      ];
      for (const body of spellings) {
        const { cut, mark } = markLayers(moved(body));
        expect(attrsOf(cut.body), body).toEqual({ transform: 'translate(1 1)', 'stroke-width': '6', d: 'M0 0h4' });
        expect(mark.body).toBe(moved(body));
      }
    });

    it('reads a tag whole when a quoted value holds a >', () => {
      const { cut } = markLayers(moved('<path data-note="a>b" fill="none" d="M0 0h4"/>'));
      expect(cut.body).toBe(moved('<path data-note="a>b" d="M0 0h4"/>'));
    });
  });

  it('reads a part\'s attributes in either quote for the hull too', () => {
    const a = markLayers('<path stroke="none" fill="currentColor" d="M0 0h4v4h-4Z"/>').cut.body;
    const b = markLayers("<path stroke='none' fill='currentColor' d='M0 0h4v4h-4Z'/>").cut.body;
    expect(a).toBe(b);
  });
});
