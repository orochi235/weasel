import { afterEach, describe, expect, it } from 'vitest';
import { registerMarker, type MarkerEntry } from '@weasel-js/stroke';
import type { Paint } from '@weasel-js/paint';
import { boundsOfPath, PathBuilder, pathFromD, type PolygonPath } from '@weasel-js/geom';
import { parseSvg, serializeSvg } from '../index';
import type { SvgNode, SvgPathNode, SvgStroke } from '../types';

const RED: Paint = { kind: 'solid', color: '#ff0000' };
const RAMP: Paint = {
  kind: 'linear-gradient', units: 'bounds', from: { x: 0, y: 0.5 }, to: { x: 1, y: 0.5 },
  stops: [{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff' }],
};
const across = new PathBuilder().moveTo(0, 0).lineTo(100, 0).build();
const down = new PathBuilder().moveTo(0, 0).lineTo(0, 100).build();

let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; });

/** Registers a head of `d` in marker units, painted as `entry` says. */
function head(d: string, entry: Pick<MarkerEntry, 'fill' | 'outline'>, fillRule: 'nonzero' | 'evenodd' = 'nonzero'): void {
  const unit = pathFromD(d) as PolygonPath;
  dispose = registerMarker({ id: 'app-head', reads: [], path: ({ size }) => ({ ...unit, coords: unit.coords.map((v) => v * size), fillRule }), ...entry });
}
const TRIANGLE = 'M0 0L-2 1L-2 -1Z';

const stroked = (path = across, stroke: Partial<SvgStroke> = {}, extra: Partial<SvgPathNode> = {}): SvgPathNode => ({
  kind: 'path', path, fill: { kind: 'none' },
  stroke: { paint: { kind: 'solid', color: '#0000ff' }, width: 4, nib: { angle: 0, ratio: 0.5 }, markerEnd: 'app-head', ...stroke }, ...extra,
});

/** The elements `nodes` writes after its path for the stroke, each by attribute. */
function outlinesOf(nodes: SvgNode[]): Element[] {
  const doc = new DOMParser().parseFromString(serializeSvg(nodes), 'image/svg+xml');
  return Array.from(doc.getElementsByTagName('path')).filter((p) => p.getAttribute('wzl:role') === 'stroke-outline');
}
const get = (el: Element, ...names: string[]) => names.map((n) => el.getAttribute(n));
const boxOf = (el: Element) => boundsOfPath(pathFromD(el.getAttribute('d')!));

describe('an outlined stroke\'s heads painted apart', () => {
  it('keeps an even-odd head\'s hole', () => {
    head('M0 -2L-4 -2L-4 2L0 2ZM-1 -1L-3 -1L-3 1L-1 1Z', { fill: RED }, 'evenodd');
    expect(get(outlinesOf([stroked()])[1], 'fill', 'fill-rule')).toEqual(['#ff0000', 'evenodd']);
  });

  it('draws a head\'s own fill under its outline in the line\'s paint, neither in the shaft\'s outline', () => {
    head(TRIANGLE, { fill: RED, outline: { width: 1 } });
    const [shaft, fill, ring, ...rest] = outlinesOf([stroked()]);
    expect(rest).toEqual([]);
    expect([shaft, fill, ring].map((e) => e.getAttribute('fill'))).toEqual(['#0000ff', '#ff0000', '#0000ff']);
    // The shaft alone is as tall as the nib draws it; the ring spans the head and half its own width past it.
    expect(boxOf(shaft).height).toBeLessThan(5);
    expect(boxOf(ring).height).toBeGreaterThan(8);
  });

  it('keeps a head wholly in the line\'s paint in the outline', () => {
    head(TRIANGLE, { outline: { width: 1 } });
    expect(outlinesOf([stroked()])).toHaveLength(1);
  });

  it('still stops the line short for a head drawn apart', () => {
    head(TRIANGLE, { fill: RED });
    const without = boxOf(outlinesOf([stroked()])[0]).width;
    dispose!();
    const unit = pathFromD(TRIANGLE) as PolygonPath;
    dispose = registerMarker({ id: 'app-head', inset: 2, fill: RED, path: ({ size }) => ({ ...unit, coords: unit.coords.map((v) => v * size) }) });
    expect(without - boxOf(outlinesOf([stroked()])[0]).width).toBeCloseTo(8, 1);
  });

  it('draws no head on a stroke with no width, whatever size the head states', () => {
    head(TRIANGLE, { fill: RED });
    expect(outlinesOf([stroked(across, { width: 0, markerEnd: { key: 'app-head', size: 5 } })]).filter((e) => e.getAttribute('fill') === '#ff0000')).toEqual([]);
  });

  it('turns a head\'s own gradient with the head', () => {
    head(TRIANGLE, { fill: RAMP });
    const [, fill] = outlinesOf([stroked(down)]);
    expect(boxOf(fill)).toMatchObject({ x: -8, y: -4, width: 8, height: 8 });
    const map = fill.getAttribute('transform')!.slice('matrix('.length, -1).split(' ').map(Number);
    [0, 1, -1, 0, 0, 100].forEach((v, i) => expect(map[i]).toBeCloseTo(v, 6));
    expect(fill.getAttribute('fill')).toMatch(/^url\(#/);
  });

  it('strokes a head\'s own outline on the head, whose box its gradient fills', () => {
    head(TRIANGLE, { fill: 'none', outline: { width: 1, paint: RAMP } });
    const [, ring] = outlinesOf([stroked()]);
    expect(boxOf(ring)).toMatchObject({ x: -8, y: -4, width: 8, height: 8 });
    expect(get(ring, 'fill', 'stroke-width', 'stroke-linecap', 'stroke-linejoin')).toEqual(['none', '4', 'round', 'round']);
    expect(ring.getAttribute('stroke')).toMatch(/^url\(#/);
  });

  it('places a head inside its node\'s rotation, and inside a mirrored parent as the shaft is', () => {
    head(TRIANGLE, { fill: RED });
    const turned = outlinesOf([stroked(across, {}, { rotation: Math.PI / 2 })]);
    expect(turned.map((e) => e.getAttribute('transform'))).toEqual(['rotate(90 50 0)', 'rotate(90 50 0) matrix(1 0 0 1 100 0)']);
    const [shaft, fill] = outlinesOf([{ kind: 'group', transform: [-1, 0, 0, 1, 0, 0], children: [stroked()] }]);
    expect(fill.getAttribute('transform')).toBe('matrix(1 0 0 1 100 0)');
    expect(fill.parentElement).toBe(shaft.parentElement);
    expect(fill.parentElement!.getAttribute('transform')).toBe('matrix(-1 0 0 1 0 0)');
  });

  it('hides every element with its path, and reads back as the one path', () => {
    head(TRIANGLE, { fill: RED, outline: { width: 1, paint: RAMP } });
    const hidden = outlinesOf([stroked(across, {}, { hidden: true })]);
    expect(hidden.map((e) => e.getAttribute('display'))).toEqual(['none', 'none', 'none']);
    for (const node of [stroked(), stroked(across, {}, { opacity: 0.5 })]) {
      const { nodes, warnings } = parseSvg(serializeSvg([node]));
      expect(warnings).toEqual([]);
      expect(nodes).toHaveLength(1);
      expect(nodes[0]).toMatchObject({ kind: 'path', stroke: { width: 4, markerEnd: 'app-head' } });
    }
  });
});
