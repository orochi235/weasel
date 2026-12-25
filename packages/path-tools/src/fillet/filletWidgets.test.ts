/**
 * A fillet widget is pressed where the overlay paints it, from the one
 * placement `filletWidgetAt` answers.
 */
import { describe, expect, it } from 'vitest';
import {
  boundsOfPath, CORNER_KEYWORDS, pathFromD, pathToAnchors, polygonFromPoints, viewWorldToScreen, withCorner,
  type AnchorSet, type PolygonPath,
} from '@weasel-js/geom';
import {
  filletWidgetAt, filletWidgetCommands, filletWidgetFrames, filletWidgets, createFilletWidgetsExtension,
  PATH_FILLETS_CHROME_ID,
} from './filletWidgets';

const extension = createFilletWidgetsExtension();

const square = (): PolygonPath =>
  polygonFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }]);

const VIEW = { x: -10, y: -10, scale: { x: 2, y: 2 } };

describe('fillet widgets', () => {
  it('offers one widget per corner anchor, and none on a flat one', () => {
    const p = polygonFromPoints([{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 100, y: 0 }, { x: 50, y: 80 }]);
    expect(filletWidgetFrames(square()).map((f) => f.index)).toEqual([0, 1, 2, 3]);
    expect(filletWidgetFrames(p).map((f) => f.index)).toEqual([0, 2, 3]);
  });

  it('sits inside the corner, 14px from the middle of its cut', () => {
    const at = filletWidgetAt(filletWidgets(square())[1], VIEW.scale);
    // At 2x, 14px is 7 world units down the bisector from (100, 0).
    expect(at.x).toBeCloseTo(100 - 7 * Math.SQRT1_2, 6);
    expect(at.y).toBeCloseTo(7 * Math.SQRT1_2, 6);
  });

  it('follows the cut as the radius grows', () => {
    const at = filletWidgetAt(filletWidgets(withCorner(square(), 1, { shape: 'bevel', radius: 20 }))[1], VIEW.scale);
    // The bevel's middle is (90, 10); the widget sits 7 further in.
    expect(at.x).toBeCloseTo(90 - 7 * Math.SQRT1_2, 6);
    expect(at.y).toBeCloseTo(10 + 7 * Math.SQRT1_2, 6);
  });

  it('is pressed as `fillet:N` from the middle of its cut, pushed in along the bisector, where it is painted', () => {
    const path = withCorner(square(), 2, { shape: 'bevel', radius: 20 });
    const anchors = pathToAnchors(path) as AnchorSet;
    const widget = filletWidgets(path)[2];
    const part = extension.parts!({ id: 'sq', node: { pose: path, data: {} }, path, anchors })[2];
    expect(part).toMatchObject({ x: 90, y: 90, hitKind: 'fillet:2', standoff: { px: 14, normal: widget.frame.bisector } });
    // Out to the corners of the 9px glyph's 1px outline, so a press anywhere on it lands.
    expect(part.hitRadiusPx).toBeCloseTo(5 * Math.SQRT2, 9);

    const at = filletWidgetAt(widget, VIEW.scale);
    const third = filletWidgetCommands(path, VIEW)[2];
    if (third.kind !== 'path') throw new Error('expected a path');
    const b = boundsOfPath(third.path);
    expect(b.x + b.width / 2).toBeCloseTo((at.x - VIEW.x) * VIEW.scale.x, 3);
    expect(b.y + b.height / 2).toBeCloseTo((at.y - VIEW.y) * VIEW.scale.y, 3);
  });

  it('puts the widget at the middle of the cut a curved edge makes', () => {
    const path = withCorner(pathFromD('M 0 80 C 30 80 60 0 100 0 L 100 100') as PolygonPath, 1, { shape: 'bevel', radius: 40 });
    // The cut runs 40 along the curve, so it ends right of x 60, and its middle right of x 80.
    expect(filletWidgets(path)[0].middle.x).toBeGreaterThan(80.5);
  });

  it('faces the glyph at the anchor on screen under a nonuniform scale', () => {
    const view = { x: 0, y: 0, scale: { x: 4, y: 1 } };
    const [cmd] = filletWidgetCommands(square(), view);
    if (cmd.kind !== 'path' || cmd.path.kind !== 'polygon') throw new Error('expected a polygon');
    // The glyph's first point is the corner opposite the one it faces.
    const back = { x: cmd.path.coords[0], y: cmd.path.coords[1] };
    const center = viewWorldToScreen(view, filletWidgetAt(filletWidgets(square())[0], view.scale));
    const anchor = viewWorldToScreen(view, { x: 0, y: 0 });
    const facing = Math.atan2(center.y - back.y, center.x - back.x);
    expect(facing).toBeCloseTo(Math.atan2(anchor.y - center.y, anchor.x - center.x), 6);
  });

  it('leaves out widgets crowded together on screen until the view zooms in', () => {
    const small = polygonFromPoints([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }]);
    expect(filletWidgetCommands(small, { x: 0, y: 0, scale: { x: 1.4, y: 1.4 } })).toHaveLength(0);
    expect(filletWidgetCommands(small, { x: 0, y: 0, scale: { x: 8, y: 8 } })).toHaveLength(4);
    const anchors = pathToAnchors(small) as AnchorSet;
    const target = { id: 'sq', node: { pose: small, data: {} }, path: small, anchors };
    expect(extension.parts!({ ...target, scale: { x: 1.4, y: 1.4 } })).toHaveLength(0);
  });

  it('neither paints nor presses a widget wholly under an anchor or handle, until the view zooms in', () => {
    // At 1x, corner 0's widget stands at (9.9, 9.9).
    const corner = 'M 0 100 L 0 0 L 100 0';
    const shown = (d: string, scale: number, anchorHitPx = 8) => {
      const path = pathFromD(d) as PolygonPath;
      const view = { x: 0, y: 0, scale: { x: scale, y: scale } };
      const target = {
        id: 'p', node: { pose: path, data: {} }, path, anchors: pathToAnchors(path) as AnchorSet, scale: view.scale, anchorHitPx,
      };
      const marks = extension.marks!({
        ...target, drawnPath: path, view, toScreen: (p) => p, selected: null, isVisible: () => true, color: (role) => role.fallback,
      });
      const parts = extension.parts!(target);
      expect(marks).toHaveLength(parts.length);
      return parts.map((p) => p.hitKind);
    };
    expect(shown(corner, 1)).toEqual(['fillet:1']);
    expect(shown(`${corner} M 10 10 L 60 60`, 1)).toEqual([]);
    expect(shown(`${corner} M 10 10 L 60 60`, 3)).toEqual(['fillet:1']);
    expect(shown(`${corner} M 60 60 C 10 10 90 70 90 60`, 1)).toEqual([]);
    // Partly covered, it can still be pressed, until the anchor's reach grows.
    expect(shown(`${corner} M 14 10 L 60 60`, 1)).toEqual(['fillet:1']);
    expect(shown(`${corner} M 14 10 L 60 60`, 1, 14)).toEqual([]);
  });

  it('draws each corner-shape keyword as a glyph of its own', () => {
    const glyphs = CORNER_KEYWORDS.map((shape) => {
      const [cmd] = filletWidgetCommands(withCorner(square(), 0, { shape, radius: 10 }), VIEW);
      if (cmd.kind !== 'path' || cmd.path.kind !== 'polygon') throw new Error('expected a polygon');
      return JSON.stringify([...cmd.path.commands, ...Array.from(cmd.path.coords, (v) => v.toFixed(2))]);
    });
    expect(new Set(glyphs).size).toBe(6);
  });

  it('draws and presses nothing while chrome-caps hides them', () => {
    const path = square();
    const anchors = pathToAnchors(path) as AnchorSet;
    const toScreen = (p: { x: number; y: number }) => p;
    const marks = (shown: boolean) => extension.marks!({
      id: 'sq', node: { pose: path, data: {} }, path, drawnPath: path, anchors, view: VIEW, toScreen, selected: null,
      isVisible: (id) => shown || id !== PATH_FILLETS_CHROME_ID, color: (role) => role.fallback,
    });
    expect(marks(true)).toHaveLength(4);
    expect(marks(false)).toHaveLength(0);
    expect(extension.parts!({ id: 'sq', node: { pose: path, data: {} }, path, anchors })
      .every((p) => p.chromeId === PATH_FILLETS_CHROME_ID)).toBe(true);
  });
});
