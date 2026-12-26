import { describe, expect, it } from 'vitest';
import { parseSvg } from '../read/parse';
import { strokeThroughMatrix } from './paintThroughMatrix';

type Fill = { kind: string; paint: Record<string, unknown> };
const fillOf = (svg: string): { fill: Fill; warnings: string[] } => {
  const r = parseSvg(svg);
  const group = r.nodes[0] as { children: { fill: Fill }[] };
  return { fill: group.children[0]!.fill, warnings: r.warnings };
};

const SVG = (transform: string, defs: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" xmlns:wzl="urn:weasel-js:svg"><defs>${defs}</defs>`
  + `<g transform="${transform}"><rect x="0" y="0" width="10" height="10" fill="url(#g)"/></g></svg>`;

const LINEAR = '<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="10" y2="10">'
  + '<stop offset="0" stop-color="#ff0000"/><stop offset="1" stop-color="#0000ff"/></linearGradient>';

describe('a user-space gradient under a group transform', () => {
  it('keeps a linear gradient\'s isolines where they were under a non-uniform scale', () => {
    // Under scale(2, 1) the line through (10, 0) and (0, 10), halfway along,
    // lands on the line through (20, 0) and (0, 10): the gradient now runs
    // perpendicular to that, toward (8, 16), not toward (20, 10).
    const { paint } = fillOf(SVG('scale(2 1)', LINEAR)).fill;
    expect(paint.from).toEqual({ x: 0, y: 0 });
    const to = paint.to as { x: number; y: number };
    expect(to.x).toBeCloseTo(8, 9);
    expect(to.y).toBeCloseTo(16, 9);
  });

  it('turns a conic gradient\'s start angle with a rotation', () => {
    const conic = '<wzl:conicGradient id="g" gradientUnits="userSpaceOnUse" cx="5" cy="5" angle="0">'
      + '<stop offset="0" stop-color="#ff0000"/><stop offset="1" stop-color="#0000ff"/></wzl:conicGradient>';
    const { paint } = fillOf(SVG('rotate(90)', conic)).fill;
    expect(paint.angle as number).toBeCloseTo(Math.PI / 2, 9);
  });

  it('warns that a radial gradient is painted circular only where no frame keeps its ellipse', () => {
    const radial = '<radialGradient id="g" gradientUnits="userSpaceOnUse" cx="5" cy="5" r="5">'
      + '<stop offset="0" stop-color="#ff0000"/><stop offset="1" stop-color="#0000ff"/></radialGradient>';
    expect(fillOf(SVG('scale(2 1)', radial)).warnings).toEqual([]);
    expect(fillOf(SVG('scale(2 0)', radial)).warnings.join('\n')).toMatch(/radial gradient/);
  });
});

describe('a user-space pattern under a group transform', () => {
  it('moves and scales its tile with the geometry it fills', () => {
    const spec = JSON.stringify({ kind: 'dots', color: '#000000', size: 5 }).replace(/"/g, '&quot;');
    const tile = `<pattern id="g" patternUnits="userSpaceOnUse" width="5" height="5" x="1" data-weasel-tile="${spec}"/>`;
    const { fill, warnings } = fillOf(SVG('translate(100 0) scale(4)', tile));
    expect(warnings).toEqual([]);
    expect(fill.paint).toMatchObject({ units: 'world', origin: { x: 104, y: 0 }, transform: [4, 0, 0, 4] });
  });
});

describe('a stroke taken through a matrix', () => {
  const INK = { kind: 'solid', color: '#000000' } as const;

  it('turns its nib with a rotation', () => {
    const out = strokeThroughMatrix({ paint: INK, width: 2, nib: { angle: 0, ratio: 0.2 } }, [0, 1, -1, 0, 0, 0]);
    // A nib reads the same turned half a turn, so its angle is compared modulo pi.
    const angle = ((out.nib!.angle % Math.PI) + Math.PI) % Math.PI;
    expect(angle).toBeCloseTo(Math.PI / 2, 9);
    expect(out.nib!.ratio).toBe(0.2);
  });

  it('swaps the sides of its vertex widths under a mirror', () => {
    const out = strokeThroughMatrix({ paint: INK, width: 2, vertexWidths: [{ left: 2, right: 8 }, 3] }, [1, 0, 0, -1, 0, 0]);
    expect(out.vertexWidths).toEqual([{ left: 8, right: 2 }, 3]);
  });
});

describe('a box-relative gradient under a group transform', () => {
  const BOX_LINEAR = '<linearGradient id="g"><stop offset="0" stop-color="#ff0000"/><stop offset="1" stop-color="#0000ff"/></linearGradient>';

  it('flips with a mirror', () => {
    const { paint } = fillOf(SVG('translate(100 0) scale(-1 1)', BOX_LINEAR)).fill;
    expect(paint).toMatchObject({ units: 'bounds', from: { x: 1, y: 0 }, to: { x: 0, y: 0 } });
  });

  it('turns with a quarter turn and stays box-relative', () => {
    const { paint } = fillOf(SVG('rotate(90)', BOX_LINEAR)).fill;
    expect(paint).toMatchObject({ units: 'bounds', from: { x: 1, y: 0 }, to: { x: 1, y: 1 } });
  });

  it('is placed on the element\'s box and turned with it under any other rotation', () => {
    const { paint } = fillOf(SVG('rotate(30)', BOX_LINEAR)).fill;
    expect(paint).toMatchObject({ units: 'local', from: { x: 0, y: 0 } });
    const to = paint.to as { x: number; y: number };
    expect(to.x).toBeCloseTo(10 * Math.cos(Math.PI / 6), 4);
    expect(to.y).toBeCloseTo(10 * Math.sin(Math.PI / 6), 4);
  });
});
