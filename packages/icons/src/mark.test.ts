import { describe, expect, it } from 'vitest';
import { markLayers } from './mark';

type Pt = readonly [number, number];
interface Cut { poly: Pt[]; band: number }

/** The cut's one hull path, as its polygon and the band its stroke adds either side of it. */
function hullOf(body: string): Cut {
  const d = /<path d="M([^"]+)Z"/.exec(body)?.[1];
  const band = Number(/stroke-width="([^"]+)"/.exec(body)?.[1]) / 2;
  expect(d, body).toBeDefined();
  return { poly: d!.split('L').map((p) => p.split(' ').map(Number) as unknown as Pt), band };
}

/** Whether `p` lies inside the cut: in the hull, or within the band of its edge. */
function inCut({ poly, band }: Cut, p: Pt, slack = 1e-6): boolean {
  const edges = poly.map((a, i) => [a, poly[(i + 1) % poly.length]!] as const);
  const inside = poly.length > 2 && (
    edges.every(([a, b]) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) >= 0)
    || edges.every(([a, b]) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) <= 0));
  const near = edges.some(([a, b]) => {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy) <= band + slack;
  });
  return inside || near;
}

const extent = (cut: Cut) => {
  const xs = cut.poly.map((p) => p[0]), ys = cut.poly.map((p) => p[1]);
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
};
const hullCut = (body: string) => hullOf(markLayers(body).cut.body);

const DOLLAR = '<path d="M15 4H7.75a2.75 2.75 0 0 0 0 5.5h4.5a2.75 2.75 0 0 1 0 5.5H5"/><path d="M10 1.5v16"/>';

describe('markLayers', () => {
  it('cuts the hull of the mark\'s ink grown by the band, so a notch between its parts is cleared too', () => {
    const cut = hullCut(DOLLAR);
    // In the notch between the bar's top and the S's upper end, further than the band from either.
    expect(inCut(cut, [14.42, -1.09])).toBe(true);
    // Past the band beyond the ink: the stroke reaches 1.5 out at the slot's scale, the band 3 more.
    expect(inCut(cut, [10, 1.5 - 4.4])).toBe(true);
    expect(inCut(cut, [10, 1.5 - 4.6])).toBe(false);
    expect(inCut(cut, [19.4, 4])).toBe(true);
    expect(inCut(cut, [19.6, 4])).toBe(false);
  });

  it('grows a stroked part by half the slot\'s stroke and a part drawn without one by nothing', () => {
    const filled = hullCut('<rect x="0" y="0" width="4" height="4" fill="currentColor" stroke="none"/>');
    const stroked = hullCut('<rect x="0" y="0" width="4" height="4" fill="currentColor"/>');
    expect(extent(filled).x0).toBeCloseTo(0, 6);
    expect(extent(filled).x1).toBeCloseTo(4, 6);
    expect(extent(stroked).x0).toBeCloseTo(-1.5, 3);
    expect(filled.band).toBeCloseTo(3, 1);
  });

  it('draws the cut as one path stroked by the band alone, over the group\'s fill', () => {
    const { cut } = markLayers('<path d="M3.5 10h13M10 3.5v13"/>');
    expect(cut.body.match(/<path/g)).toHaveLength(1);
    expect(hullOf(cut.body).band).toBeCloseTo(3, 1);
    expect(cut.attrs).toContain('fill="currentColor"');
  });

  it('reads arc flags written without a separator', () => {
    expect(markLayers('<path d="M0 0a2 2 0 014 0"/>').cut.body).toBe(markLayers('<path d="M0 0a2 2 0 0 1 4 0"/>').cut.body);
  });

  it('reads a part\'s attributes in either quote', () => {
    const a = markLayers('<path stroke="none" fill="currentColor" d="M0 0h4v4h-4Z"/>').cut.body;
    const b = markLayers("<path stroke='none' fill='currentColor' d='M0 0h4v4h-4Z'/>").cut.body;
    expect(a).toBe(b);
  });

  it('cuts nothing for a mark that inks nothing', () => {
    expect(markLayers('<path stroke="none" d="M0 0h4"/>').cut.body).toBe('');
  });

  describe('the hull reads what the renderer draws', () => {
    it('moves the hull by a CSS transform in a style', () => {
      const e = extent(hullCut('<path style="transform:translate(6px, 6px)" d="M2 2h4"/>'));
      expect([e.x0, e.x1, e.y0, e.y1].map((v) => Math.round(v * 100) / 100)).toEqual([6.5, 13.5, 6.5, 9.5]);
    });

    it('leaves out a part that paints neither fill nor stroke', () => {
      const e = extent(hullCut('<rect width="20" height="20" fill="none" stroke="none"/><path d="M8 10h4"/>'));
      expect(e.x0).toBeCloseTo(6.5, 3);
      expect(e.y1).toBeCloseTo(11.5, 3);
    });

    it('reaches a mitered join\'s tip', () => {
      const e = extent(hullCut('<path stroke-linejoin="miter" d="M5 13L10 5L15 13"/>'));
      expect(e.y0).toBeCloseTo(5 - 1.5 / Math.sin(Math.atan2(5, 8)), 3);
    });

    it('stops at a butt cap\'s flat end', () => {
      const e = extent(hullCut('<path stroke-linecap="butt" d="M4 10h12"/>'));
      expect(e.x0).toBeCloseTo(4, 3);
      expect(e.x1).toBeCloseTo(16, 3);
    });

    it('reflects a smooth curve\'s control only from a curve of its own family', () => {
      expect(extent(hullCut('<path d="M2 10 Q5 2 8 10 S12 10 16 10"/>')).y1).toBeCloseTo(11.5, 3);
      expect(extent(hullCut('<path d="M2 10 C4 2 6 2 8 10 T16 10"/>')).y1).toBeCloseTo(11.5, 3);
    });

    it('counts no ink for a pen lift with no segment after it', () => {
      const e = extent(hullCut('<path d="M5 10H15 M2 2"/>'));
      expect(e.x0).toBeCloseTo(3.5, 3);
      expect(e.y0).toBeCloseTo(8.5, 3);
    });

    it('grows the band on the frame, not scaled by the mark\'s own transform', () => {
      const cut = hullCut('<g transform="scale(.5)"><path d="M8 20h24"/></g>');
      const e = extent(cut);
      expect(e.y0).toBeCloseTo(9.25, 3);
      expect(e.y1).toBeCloseTo(10.75, 3);
      expect(cut.band).toBeCloseTo(3, 1);
    });

    it('clips the ink to a nested viewport, then reaches the band past its edge', () => {
      const cut = hullCut('<svg x="0" y="0" width="10" height="10"><path d="M5 5h20"/></svg>');
      expect(extent(cut).x1).toBeCloseTo(10, 3);
      expect(inCut(cut, [12.9, 5])).toBe(true);
      expect(inCut(cut, [13.1, 5])).toBe(false);
    });

    it('maps a nested viewport\'s viewBox', () => {
      const e = extent(hullCut('<svg x="10" y="0" width="10" height="10" viewBox="0 0 20 20" stroke="none" fill="currentColor"><rect width="20" height="20"/></svg>'));
      expect([e.x0, e.x1, e.y0, e.y1].map((v) => Math.round(v * 1000) / 1000)).toEqual([10, 20, 0, 10]);
    });

    it('holds every inked point of a random mark, grown by the band, in the cut', () => {
      let seed = 1950;
      const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
      const at = (lo: number, hi: number) => Math.round((lo + rnd() * (hi - lo)) * 100) / 100;
      for (let trial = 0; trial < 40; trial++) {
        const w = at(0.5, 4);
        const pts: Pt[] = Array.from({ length: 2 + Math.floor(rnd() * 3) }, () => [at(2, 18), at(2, 18)] as const);
        const [cx, cy, r] = [at(4, 16), at(4, 16), at(1, 4)];
        const [a, b, c, d, e, f] = [at(0.4, 1.4), at(-0.5, 0.5), at(-0.5, 0.5), at(0.4, 1.4), at(-4, 4), at(-4, 4)];
        const body = `<g transform="matrix(${a} ${b} ${c} ${d} ${e} ${f})">`
          + `<path stroke-width="${w}" d="M${pts.map((p) => p.join(' ')).join('L')}"/>`
          + `<circle cx="${cx}" cy="${cy}" r="${r}" fill="currentColor" stroke="none"/></g>`;
        const cut = hullCut(body);
        // The ink in the group's own units: round-capped, round-joined capsules, and the disc.
        const ink: Pt[] = [];
        for (let k = 0; k < 24; k++) {
          const phi = (2 * Math.PI * k) / 24;
          for (const p of pts) ink.push([p[0] + (w / 2) * Math.cos(phi), p[1] + (w / 2) * Math.sin(phi)]);
          ink.push([cx + r * Math.cos(phi), cy + r * Math.sin(phi)]);
        }
        for (const [x, y] of ink) {
          const q: Pt = [a * x + c * y + e, b * x + d * y + f];
          for (let k = 0; k < 8; k++) {
            const psi = (2 * Math.PI * k) / 8;
            const grown: Pt = [q[0] + 3 * Math.cos(psi), q[1] + 3 * Math.sin(psi)];
            expect(inCut(cut, grown, 1e-4), `${body} at ${grown.join(',')}`).toBe(true);
          }
        }
      }
    });
  });

  describe('a mark the hull cannot read', () => {
    const HULL = /^<path d="M[-\d. L]*Z" stroke-width="[\d.]+" stroke-linejoin="round" stroke-linecap="round"\/>$/;
    const cutOf = (body: string) => markLayers(`<text fill="currentColor">$</text>${body}`).cut.body;

    it('falls back to the outline for text, <use>, or a transform it cannot resolve, and not for one it can', () => {
      for (const body of ['<text>$</text>', '<use href="#x"/>', '<path style="transform:translate(10%)" d="M0 0h4"/>']) {
        expect(markLayers(body).cut.body, body).not.toMatch(HULL);
      }
      for (const body of ['<g transform="translate(1 1)"><path d="M0 0h4"/></g>', '<svg><path d="M0 0h4"/></svg>']) {
        expect(markLayers(body).cut.body, body).toMatch(HULL);
      }
    });

    it('keeps a transform it cannot resolve in the outline cut', () => {
      expect(markLayers('<path style="transform:translate(10%)" d="M0 0h4"/>').cut.body).toContain('style="transform: translate(10%)"');
    });

    it('gives a part drawn without a stroke exactly the band as its stroke', () => {
      expect(cutOf('<path stroke-width="1" stroke="none" fill="currentColor" d="M0 0h4"/>'))
        .toContain('<path d="M0 0h4" fill="currentColor" fill-opacity="1" stroke="currentColor" stroke-opacity="1" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>');
    });

    it('grows an explicit stroke width by the band on both sides', () => {
      expect(cutOf('<path stroke-width="2" d="M4 10h12"/>')).toMatch(/<path d="M4 10h12"[^>]* stroke-width="8"/);
    });

    it('paints every part in the cut\'s own paint, from attributes and styles alike', () => {
      for (const body of ['<path stroke="#fff" d="M2 10H18"/>', '<path style="stroke: #fff; color: #fff" d="M2 10H18"/>']) {
        const cut = cutOf(body);
        expect(cut, body).not.toContain('#fff');
        expect(cut, body).toMatch(/<path d="M2 10H18" fill="currentColor"[^>]* stroke="currentColor"/);
      }
    });

    it('divides the added width by the transform\'s scale', () => {
      expect(markLayers('<g transform="scale(.5)"><text>a</text><path d="M8 20h24"/></g>').cut.body)
        .toMatch(/<path d="M8 20h24"[^>]* stroke-width="15"/);
    });

    it('grows a nested viewport by half the band each way', () => {
      expect(markLayers('<svg x="0" y="0" width="10" height="10" viewBox="0 0 10 10"><text>a</text></svg>').cut.body)
        .toMatch(/^<svg x="-3" y="-3" width="16" height="16" viewBox="-3 -3 16 16"><g transform="matrix\(1 0 0 1 0 0\)">/);
    });

    it('leaves out a part that paints nothing, and fills a stroked part\'s interior', () => {
      expect(cutOf('<rect width="20" height="20" fill="none" stroke="none"/>')).not.toContain('<rect');
      expect(cutOf('<circle cx="10" cy="10" r="6" fill="none"/>')).toMatch(/<circle cx="10" cy="10" r="6" fill="currentColor"/);
    });

    it('draws a mitered part again mitered beside the round copy', () => {
      const cut = cutOf('<path stroke-linejoin="miter" d="M5 13L10 5L15 13"/>');
      expect(cut).toContain('stroke-linejoin="round"');
      expect(cut).toContain('stroke-linejoin="miter" stroke-miterlimit="4"');
    });

    it('reads a tag whole when a quoted value holds a >', () => {
      expect(markLayers('<text data-note="a>b" fill="currentColor">a</text>').cut.body).toContain('data-note="a>b"');
    });
  });
});
