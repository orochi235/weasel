import { polylineFromPoints } from '@weasel-js/core/math';
import { describe, expect, it } from 'vitest';
import type { DiagramLabel } from '../labelTrait';
import { placeLabels, type PlaceLabel, type PlaceLabelsInput } from './place';
import { labelCenter } from './station';

const flat = (id: string, y = 0) => ({ id, points: [{ x: 0, y }, { x: 400, y }] });
const label = (edge: string, placement: DiagramLabel = { at: 'mid', offset: 9 }, extra: Partial<PlaceLabel> = {}): PlaceLabel =>
  ({ id: `${edge}/label`, edge, placement, size: { width: 40, height: 10 }, ...extra });

/** The box `label` takes on its route in `input`, at `spot` or else where it stands. */
function boxOf(input: PlaceLabelsInput, l: PlaceLabel, spot?: { at: number; offset: number } | null) {
  const route = input.routes.find((r) => r.id === l.edge)!;
  const placement = spot ? { ...l.placement, placed: spot } : l.placement;
  const c = labelCenter(polylineFromPoints([...route.points]), placement, l.size)!;
  return { x: c.x - 20, y: c.y - 5, width: 40, height: 10 };
}

const overlap = (a: { x: number; y: number; width: number; height: number }, b: typeof a) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe('placeLabels', () => {
  it('keeps a clear preferred station', () => {
    const input = { shapes: [], routes: [flat('e')], labels: [label('e')] };
    expect(placeLabels(input)).toEqual(new Map([['e/label', null]]));
  });

  it('reads a station named for an Object.prototype member as the middle', () => {
    const shapes = [{ id: 's', box: { x: 170, y: -30, width: 60, height: 25 } }];
    const run = (at: string) => placeLabels({ shapes, routes: [flat('e')], labels: [label('e', { at, offset: 9 } as never)] }).get('e/label');
    expect(run('toString')).toEqual(run('mid'));
  });

  it('flips to the other side of the line when a shape covers it', () => {
    const input = { shapes: [{ id: 's', box: { x: 170, y: -30, width: 60, height: 25 } }], routes: [flat('e')], labels: [label('e')] };
    expect(placeLabels(input).get('e/label')).toEqual({ at: 0.5, offset: -9 });
  });

  it('slides along the line when shapes cover both sides', () => {
    const shapes = [
      { id: 'over', box: { x: 175, y: -30, width: 50, height: 25 } },
      { id: 'under', box: { x: 175, y: 5, width: 50, height: 25 } },
    ];
    const input = { shapes, routes: [flat('e')], labels: [label('e')] };
    const spot = placeLabels(input).get('e/label')!;
    expect(Math.abs(spot.at - 0.5)).toBeCloseTo(48 / 400, 9);
    for (const s of shapes) expect(overlap(boxOf(input, input.labels[0]!, spot), s.box)).toBe(false);
  });

  it('separates two labels on parallel connectors', () => {
    const input = {
      shapes: [],
      routes: [flat('a', 0), flat('b', 6)],
      labels: [label('b', { at: 'mid' }), label('a', { at: 'mid' })],
    };
    const out = placeLabels(input);
    expect(out.get('a/label')).toBeNull();
    const [a, b] = [input.labels[1]!, input.labels[0]!];
    expect(overlap(boxOf(input, a, out.get('a/label')), boxOf(input, b, out.get('b/label')))).toBe(false);
  });

  it('answers the same whatever order the labels come in', () => {
    const shapes = [{ id: 's', box: { x: 150, y: -40, width: 100, height: 80 } }];
    const routes = [flat('a', 0), flat('b', 6), flat('c', -6)];
    const labels = [label('a'), label('b'), label('c')];
    const one = placeLabels({ shapes, routes, labels });
    const two = placeLabels({ shapes, routes: [...routes].reverse(), labels: [...labels].reverse() });
    expect([...two].sort()).toEqual([...one].sort());
  });

  it('leaves a label that is not moving where it stands, and steers the moving ones off it', () => {
    const still = label('b', { at: 'mid' }, { moving: false });
    const input = { shapes: [], routes: [flat('a', 0), flat('b', 6)], labels: [label('a', { at: 'mid' }), still] };
    const out = placeLabels(input);
    expect(out.has('b/label')).toBe(false);
    expect(out.get('a/label')).not.toBeNull();
  });

  it('never moves a label that opts out', () => {
    const input = {
      shapes: [{ id: 's', box: { x: 170, y: -30, width: 60, height: 25 } }],
      routes: [flat('e')],
      labels: [label('e', { at: 'mid', offset: 9, dodge: false })],
    };
    expect(placeLabels(input).size).toBe(0);
  });

  it('starts from the point layout left room at', () => {
    const input = { shapes: [], routes: [flat('e')], labels: [label('e', { at: { near: { x: 100, y: -20 } }, offset: 9 })] };
    expect(placeLabels(input).get('e/label')).toBeNull();
    const blocked = { ...input, shapes: [{ id: 's', box: { x: 70, y: -30, width: 60, height: 25 } }] };
    expect(placeLabels(blocked).get('e/label')).toEqual({ at: 0.25, offset: -9 });
  });

  it('slides a wide label along an upright connector by its height, not its width', () => {
    const route = { id: 'e', points: [{ x: 0, y: 0 }, { x: 0, y: 60 }] };
    const wide = label('e', { at: 'mid' }, { size: { width: 80, height: 10 } });
    const shape = { id: 's', box: { x: -50, y: 22, width: 100, height: 16 } };
    const spot = placeLabels({ shapes: [shape], routes: [route], labels: [wide] }).get('e/label');
    expect(spot).not.toBeNull();
    expect(Math.abs(spot!.at * 60 - 30)).toBeCloseTo(18, 9);
  });

  it('steps a label along a level connector by its width, as before', () => {
    const shapes = [
      { id: 'over', box: { x: 175, y: -30, width: 50, height: 25 } },
      { id: 'under', box: { x: 175, y: 5, width: 50, height: 25 } },
    ];
    const spot = placeLabels({ shapes, routes: [flat('e')], labels: [label('e')] }).get('e/label')!;
    expect(Math.abs(spot.at - 0.5) * 400).toBeCloseTo(48, 9);
  });

  for (const [end, upright] of [['start', false], ['end', false], ['start', true], ['end', true]] as const) {
    it(`flips an inset ${end} label across ${upright ? 'an upright' : 'a level'} connector from where it stands`, () => {
      const route = { id: 'e', points: upright ? [{ x: 0, y: 0 }, { x: 0, y: 400 }] : [{ x: 0, y: 0 }, { x: 400, y: 0 }] };
      const l = label('e', { at: end, offset: 9, inset: 10 });
      const path = polylineFromPoints([...route.points]);
      const home = labelCenter(path, l.placement, l.size)!;
      // Covers the label's whole side of the line, so no slide along it is clear.
      const shape = { id: 's', box: upright ? { x: home.x - 23, y: -100, width: 46, height: 600 } : { x: -100, y: home.y - 8, width: 600, height: 16 } };
      const spot = placeLabels({ shapes: [shape], routes: [route], labels: [l] }).get('e/label')!;
      expect(spot.offset).toBe(-9);
      const flipped = labelCenter(path, { ...l.placement, placed: spot }, l.size)!;
      const mirror = upright ? { x: -home.x, y: home.y } : { x: home.x, y: -home.y };
      expect(flipped.x).toBeCloseTo(mirror.x, 9);
      expect(flipped.y).toBeCloseTo(mirror.y, 9);
    });
  }

  it('moves a label off another connector to a clear station, however far', () => {
    // The crossing runs through the label's preference and its flip alike.
    const input = { shapes: [], routes: [flat('e'), { id: 'x', points: [{ x: 200, y: -100 }, { x: 200, y: 100 }] }], labels: [label('e')] };
    const spot = placeLabels(input).get('e/label');
    expect(spot).toEqual({ at: 248 / 400, offset: 9 });
  });

  it('lets the lesser overlap win a near tie, however far it moves', () => {
    const shapes = [
      { id: 'over', box: { x: 178, y: -21, width: 10, height: 14 } },
      { id: 'under', box: { x: 178, y: 7, width: 9.999, height: 14 } },
      { id: 'left', box: { x: 0, y: -40, width: 177, height: 80 } },
      { id: 'right', box: { x: 223, y: -40, width: 177, height: 80 } },
    ];
    expect(placeLabels({ shapes, routes: [flat('e')], labels: [label('e')] }).get('e/label')).toEqual({ at: 0.5, offset: -9 });
  });
});

