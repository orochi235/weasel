import { afterEach, describe, expect, it } from 'vitest';
import type { MarkerDrawing, Stroke } from '@weasel-js/paint';
import { boundsOfPath, defaultOpenFill, fillsOpenSubpaths, pathFromD, setDefaultOpenFill, type PolygonPath } from '@weasel-js/geom';
import { alignedRibbonStroke } from './alignedRibbonStroke';
import { markerHeads } from './markerHeads';
import { markerReach } from './markerReach';
import { _resetMarkersForTests, getMarker, markerFromDrawing, markerOf, registerMarker } from './strokeMarkers';
import { markerInset } from './markerInset';
import { strokeAtScale } from './strokeAtScale';
import { strokeToPath } from './strokeToPath';

const TIP: MarkerDrawing = { d: 'M0 0L-2 1L-2 -1Z', inset: 2 };
const LINE = pathFromD('M0 0L50 0') as PolygonPath;
const stroke: Stroke = { paint: { color: '#000' }, width: 3, markerEnd: { key: 'tip', drawing: TIP } };
const headCoords = (s: Stroke) => markerHeads(LINE, s, 3, undefined).flatMap((h) => [...h.path.coords]);

describe('a marker its reference carries', () => {
  afterEach(() => _resetMarkersForTests());

  it('places, sizes, insets and reaches as a registered marker of the same shape does', () => {
    const { reads: _r, ...entry } = markerFromDrawing('app-tip', TIP);
    registerMarker(entry);
    const named: Stroke = { ...stroke, markerEnd: 'app-tip' };
    expect(headCoords(stroke)).toEqual(headCoords(named));
    expect(markerReach(stroke)).toEqual(markerReach(named));
    expect(markerInset(stroke.markerEnd, 3)).toBe(6);
    expect(boundsOfPath(strokeToPath(LINE, stroke))).toEqual(boundsOfPath(strokeToPath(LINE, named)));
  });

  it('wins over the marker registered under its key, and leaves that one registered', () => {
    const arrow = getMarker('arrow');
    expect(markerOf({ key: 'arrow', drawing: TIP })).not.toBe(arrow);
    expect(markerOf({ key: 'arrow', size: 2 })).toBe(arrow);
    expect(markerOf('arrow')).toBe(arrow);
    expect(markerOf(undefined)).toBeUndefined();
  });

  it('keeps one entry for as long as the drawing lives', () => {
    expect(markerOf({ key: 'tip', size: 4, drawing: TIP })).toBe(markerOf({ key: 'tip', drawing: TIP }));
  });

  it('comes through the copies a stroke is resolved into', () => {
    expect(alignedRibbonStroke(stroke).markerEnd).toEqual({ key: 'tip', size: 3, drawing: TIP });
    expect(strokeAtScale({ ...stroke, markerEnd: { key: 'tip', size: { px: 8 }, drawing: TIP } }, 2).markerEnd)
      .toEqual({ key: 'tip', size: 4, drawing: TIP });
  });

  it('takes the opacity of its reference in its own paints alone, as one entry per opacity', () => {
    const drawing: MarkerDrawing = { ...TIP, fill: { color: '#f00', opacity: 0.8 }, outline: { width: 1 } };
    const half = { key: 'tip', opacity: 0.5, drawing };
    expect(markerOf(half)).toMatchObject({ fill: { color: '#f00', opacity: 0.4 }, outline: { width: 1 }, inset: 2 });
    expect(markerOf(half)).toBe(markerOf({ ...half, size: 3 }));
    expect(markerOf({ ...half, opacity: 1 })).toBe(markerOf({ key: 'tip', drawing }));
    expect(markerOf({ key: 'arrow', opacity: 0.5 })).toBe(getMarker('arrow'));
    expect(alignedRibbonStroke({ ...stroke, markerEnd: half }).markerEnd).toEqual({ ...half, size: 3 });
  });

  it('fills an open subpath as SVG does, whatever the default open fill is', () => {
    const before = defaultOpenFill();
    setDefaultOpenFill('none');
    try {
      const path = markerFromDrawing('open', { d: 'M0 0L4 2L0 4' }).path({ size: 1, stroke }) as PolygonPath;
      expect(fillsOpenSubpaths(path)).toBe(true);
    } finally {
      setDefaultOpenFill(before);
    }
  });

  it('fills by its own rule', () => {
    expect((markerFromDrawing('r', { ...TIP, fillRule: 'evenodd' }).path({ size: 1, stroke }) as PolygonPath).fillRule).toBe('evenodd');
    expect((markerFromDrawing('r', TIP).path({ size: 1, stroke }) as PolygonPath).fillRule).toBe('nonzero');
  });
});
