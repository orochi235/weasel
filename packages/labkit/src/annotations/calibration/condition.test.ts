import { expect, it } from 'vitest';
import {
  type CalibrationConfig,
  pictureSize,
  SCALES,
  scrolledPaneHeight,
  ZOOMS,
} from './condition';
import { EXERCISES } from './exercises';

it('a scrolled pane is tall enough to show every guide whole, at every scale and zoom', () => {
  for (const scale of SCALES) {
    for (const zoom of ZOOMS) {
      for (const ex of EXERCISES) {
        const c: CalibrationConfig = { scale, zoom, scrolled: true, focus: ex.id };
        const g = ex.guide;
        const ys =
          g.kind === 'box'
            ? [g.box.y, g.box.y + g.box.height]
            : g.kind === 'segment'
              ? [g.a.y, g.b.y]
              : g.points.map((p) => p.y);
        const tall = (Math.max(...ys) - Math.min(...ys)) * Number(scale) * Number(zoom);
        expect(scrolledPaneHeight(c), `${ex.id} at ${scale}×, zoom ${zoom}`).toBeGreaterThanOrEqual(
          tall,
        );
        expect(scrolledPaneHeight(c)).toBeLessThan(pictureSize(c).height);
      }
    }
  }
});
