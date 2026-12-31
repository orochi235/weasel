import { useState } from 'react';
import {
  HOME_VIEW, SceneCanvas, createPagesLayer, fitViewToPage, useScene, zoomAt, type SceneCanvasApi,
} from '@weasel-js/core';
import type { Fill } from '@weasel-js/paint';
import { Bar } from '@weasel-js/ui/components/Bar';
import { Button } from '@weasel-js/ui/components/Button';
import { PageCaption } from './PageCaption';
import { CANVAS, PAGE } from './page';
import './Stoat.css';

/** What a box holds. The default painter reads `fill` and draws `label` over it. */
interface BoxData {
  label: string;
  fill: Fill;
}

/** How far the view may pan: the page with 200 world units around it. */
const PAN_LIMIT = { x: -200, y: -200, width: 1000, height: 700 };
/** How far the buttons may zoom: 25% to 400%. */
const ZOOM_LIMITS = { min: 0.25, max: 4 };
/** The screen point the zoom buttons zoom about: the canvas's center. */
const CENTER = { x: CANVAS.width / 2, y: CANVAS.height / 2 };
/** The view that shows the whole page. */
const FIT = fitViewToPage(PAGE, CANVAS, HOME_VIEW) ?? HOME_VIEW;

const pageLayer = createPagesLayer([PAGE], { fill: '#ffffff' });

export function Stoat() {
  const scene = useScene<BoxData, 'boxes'>({
    systemLayers: [{ id: 'boxes' }],
    initial: [
      { kind: 'mark', layer: 'boxes', pose: { x: 40, y: 40, width: 120, height: 80 }, data: { label: 'Start', fill: { paint: { color: '#9ecae1' } } } },
      { kind: 'mark', layer: 'boxes', pose: { x: 220, y: 40, width: 120, height: 80 }, data: { label: 'Work', fill: { paint: { color: '#a1d99b' } } } },
      { kind: 'mark', layer: 'boxes', pose: { x: 400, y: 40, width: 120, height: 80 }, data: { label: 'Done', fill: { paint: { color: '#fdae6b' } } } },
    ],
  });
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
          layers={{ page: { layer: pageLayer, before: 'scene' } }}
        />
        <PageCaption canvas={canvas} page={PAGE} />
      </div>
    </div>
  );
}
