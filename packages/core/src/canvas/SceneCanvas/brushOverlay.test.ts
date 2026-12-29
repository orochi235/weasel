import { describe, expect, it } from 'vitest';
import { boundsOfPath, circlePath, polylineFromPoints } from '@weasel-js/geom';
import { brushOverlayCommands } from './brushOverlay';

const STYLE = { fill: 'rgba(0, 0, 255, 0.2)', stroke: '#0000ff', lineWidth: 1 };

describe('brushOverlayCommands', () => {
  it('paints the swept area as a round-capped band as wide as the brush, then its rim', () => {
    const pts = [{ x: 0, y: 0 }, { x: 40, y: 0 }];
    expect(brushOverlayCommands(pts, 10, STYLE)).toEqual([
      {
        kind: 'path',
        path: polylineFromPoints(pts),
        stroke: { paint: { color: STYLE.fill }, width: 20, cap: 'round', join: 'round' },
      },
      {
        kind: 'path',
        path: circlePath(40, 0, 10),
        stroke: { paint: { color: STYLE.stroke }, width: 1 },
      },
    ]);
  });

  it('fills a single dab, which has no band to stroke', () => {
    const [dab, rim] = brushOverlayCommands([{ x: 5, y: 6 }], 4, STYLE);
    expect(dab).toEqual({ kind: 'path', path: circlePath(5, 6, 4), fill: { paint: { color: STYLE.fill } } });
    expect(rim).toMatchObject({ path: circlePath(5, 6, 4) });
  });

  it('keeps the swept size from each sample through size and nonuniform zoom changes', () => {
    const points = [
      { x: 10, y: 0, footprint: { radiusPx: 8, scale: { x: 1, y: 1 } } },
      { x: 40, y: 0, footprint: { radiusPx: 3, scale: { x: 2, y: 4 } } },
    ];
    const [band, rim] = brushOverlayCommands(points, 2, STYLE, { x: 2, y: 4 });
    expect(band?.fill).toEqual({ paint: { color: STYLE.fill } });
    expect(boundsOfPath(band!.path)).toMatchObject({ x: -6, y: -32, width: 49, height: 64 });
    expect(rim?.path).toEqual(circlePath(40, 0, 2));
  });

  it('paints nothing for an empty path', () => {
    expect(brushOverlayCommands([], 4, STYLE)).toEqual([]);
  });
});
