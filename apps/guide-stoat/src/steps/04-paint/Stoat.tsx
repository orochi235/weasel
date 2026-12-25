import { useEffect, useState } from 'react';
import {
  HOME_VIEW, SceneCanvas, createPagesLayer, fitViewToPage, nodeShapesOf, useScene, zoomAt,
  type Paint, type PlacedPage, type SceneCanvasApi,
} from '@weasel-js/core';
import { createGridLayer } from '@weasel-js/guides';
import { BOX_PAINTER, type BoxData } from './drawBox';
import { Bar } from '@weasel-js/ui/components/Bar';
import { Button } from '@weasel-js/ui/components/Button';
import { PageCaption } from '../03-view/PageCaption';
import '../03-view/Stoat.css';

/** The canvas's size in CSS pixels. */
export const CANVAS = { width: 560, height: 320 };
/** The page: a sheet 600 by 300 world units, its top-left corner at the world origin. */
export const PAGE: PlacedPage = { id: 'page-1', index: 0, x: 0, y: 0, width: 600, height: 300 };
/** How far the view may pan: the page with 200 world units around it. */
const PAN_LIMIT = { x: -200, y: -200, width: 1000, height: 700 };
/** How far the buttons may zoom: 25% to 400%. */
const ZOOM_LIMITS = { min: 0.25, max: 4 };
/** The screen point the zoom buttons zoom about: the canvas's center. */
const CENTER = { x: CANVAS.width / 2, y: CANVAS.height / 2 };
/** The last box's fill: a gradient across the box, left to right, in `'bounds'` units so it moves with it. */
const DONE_FILL: Paint = {
  kind: 'linear-gradient',
  from: { x: 0, y: 0.5 },
  to: { x: 1, y: 0.5 },
  stops: [{ offset: 0, color: '#fdd0a2' }, { offset: 1, color: '#fd8d3c' }],
  units: 'bounds',
};
/** The view that shows the whole page. */
const FIT = fitViewToPage(PAGE, CANVAS, HOME_VIEW) ?? HOME_VIEW;

const pageLayer = createPagesLayer([PAGE], { fill: '#ffffff' });
// --8<-- [start:grid-layer]
/** A line every 20 world units and a darker one every 100, drawn on the page and nowhere else. */
const gridLayer = createGridLayer({ spacing: 20, accentEvery: 5, bounds: () => PAGE });
// --8<-- [end:grid-layer]

export function Stoat() {
  const scene = useScene<BoxData, 'boxes'>({
    systemLayers: [{ id: 'boxes' }],
    initial: [
      { kind: 'mark', layer: 'boxes', pose: { x: 40, y: 40, width: 120, height: 80 }, data: { label: 'Start', fill: { paint: { color: '#9ecae1' } }, stroke: { paint: { color: '#3182bd' }, width: 2 } } },
      { kind: 'mark', layer: 'boxes', pose: { x: 220, y: 40, width: 120, height: 80 }, data: { label: 'Work', fill: { paint: { color: '#a1d99b' } }, stroke: { paint: { color: '#31a354' }, width: 2 } } },
      { kind: 'mark', layer: 'boxes', pose: { x: 400, y: 40, width: 120, height: 80 }, data: { label: 'Done', fill: { paint: DONE_FILL }, stroke: { paint: { color: '#e6550d' }, width: 2, dash: [6, 4] } } },
    ],
  });
  // --8<-- [start:register-painter]
  // The scene's own painters, consulted before the module-wide ones: Stoat's painter draws this scene and no other.
  useEffect(() => nodeShapesOf(scene).register(BOX_PAINTER), [scene]);
  // --8<-- [end:register-painter]
  const [canvas, setCanvas] = useState<SceneCanvasApi | null>(null);
  const zoomBy = (factor: number) => canvas?.setView((view) => zoomAt(view, CENTER, factor, ZOOM_LIMITS));
  const fit = () => canvas?.setView((view) => fitViewToPage(PAGE, CANVAS, view) ?? view);
  return (
    <div className="stoat">
      <Bar label="View" wrap>
        <Button onClick={() => zoomBy(1.25)}>Zoom in</Button>
        <Button onClick={() => zoomBy(1 / 1.25)}>Zoom out</Button>
        <Button onClick={fit}>Fit page</Button>
        <Button onClick={() => canvas?.setView(HOME_VIEW)}>100%</Button>
      </Bar>
      <div className="stoat-stage">
        <SceneCanvas
          ref={setCanvas}
          className="stoat-workspace"
          width={CANVAS.width}
          height={CANVAS.height}
          scene={scene}
          defaultView={FIT}
          viewBounds={PAN_LIMIT}
          layers={{
            grid: { layer: gridLayer },
            page: { layer: pageLayer, before: 'grid' },
          }}
        />
        <PageCaption canvas={canvas} page={PAGE} />
      </div>
    </div>
  );
}
