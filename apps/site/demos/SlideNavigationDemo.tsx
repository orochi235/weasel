import { useMemo, useRef, useState } from 'react';
import { solid } from '@weasel-js/paint';
import {
  SceneCanvas, asNodeId, createCanvasCamera, createPageRun, createPresentationContribution, createScene, fitViewToPage,
  createPagesLayer, pageShown, placedPagesOf, stepPresentation, type CanvasSize, type PlacedPage, type RectPose,
  type SceneCanvasApi,
} from '@weasel-js/core';
import type { Path, View } from '@weasel-js/geom';
import * as corePresets from '@weasel-js/core/presets';
import { createTextPreset } from '@weasel-js/text-tools';
import { DemoStage } from './DemoStage';

const W = 640, H = 360;
const SLIDE = { width: 320, height: 180 };
const TEXT = createTextPreset({ editor: false });
const FEATURES = [corePresets.view, TEXT];
const SLIDES = [
  { id: 'title', heading: 'Quarterly review', color: '#3d6bd8' },
  { id: 'growth', heading: 'Growth', color: '#2f9e6e' },
  { id: 'risks', heading: 'Risks', color: '#d8693d' },
  { id: 'next', heading: 'Next steps', color: '#8a4fd8' },
];

type Data = { text?: string; style?: { fontSize: number }; path?: Path; fill?: { paint: ReturnType<typeof solid> } };

/** A paged scene: one page per slide, each holding its heading and a colored bar. */
function deck() {
  const scene = createScene<Data, 'paper', RectPose>({ systemLayers: [{ id: 'paper' }] });
  createPageRun(scene, SLIDES.map((s) => ({ id: s.id, ...SLIDE })), { gap: 60 });
  for (const s of SLIDES) {
    scene.add({
      kind: 'mark', layer: 'paper', parent: asNodeId(s.id), pose: { x: 24, y: 24, width: 272, height: 40 },
      data: { text: s.heading, style: { fontSize: 26 }, fill: { paint: solid('#1d1d1f') } },
    });
    scene.add({
      kind: 'mark', layer: 'paper', parent: asNodeId(s.id), pose: { x: 24, y: 120, width: 272, height: 20 },
      data: { path: { kind: 'rect', x: 0, y: 0, width: 1, height: 1 }, fill: { paint: solid(s.color) } },
    });
  }
  return scene;
}

/** Whether two views are the same camera to within half a screen pixel. */
function fitted(a: View, b: View): boolean {
  const px = 0.5 / Math.max(Math.abs(a.scale.x), Math.abs(a.scale.y));
  return Math.abs(a.x - b.x) < px && Math.abs(a.y - b.y) < px
    && Math.abs(a.scale.x / b.scale.x - 1) < 1e-3 && Math.abs(a.scale.y / b.scale.y - 1) < 1e-3;
}

/**
 * Refits the page in view when the stage resizes, if the view was that page's fit at the old size (or is gliding
 * to it); a view the reader panned or zoomed is left where it is.
 */
function useRefitOnResize(pages: readonly PlacedPage[]) {
  const api = useRef<SceneCanvasApi>(null);
  // The size the view was last fitted at: `start` fits the stage's opening size.
  const size = useRef<CanvasSize>({ width: W, height: H });
  const onResize = (next: CanvasSize) => {
    // Nothing fits a collapsed stage, so the size last fitted at stays the one to compare with.
    if (!(next.width > 0 && next.height > 0)) return;
    const was = size.current;
    size.current = next;
    if (!api.current || (was.width === next.width && was.height === next.height)) return;
    const camera = createCanvasCamera(api.current);
    const page = pageShown(pages, camera);
    const view = camera.target?.() ?? camera.get();
    const fit = page && fitViewToPage(page, was, view);
    if (page && fit && fitted(fit, view)) stepPresentation(camera, pages, { to: page.id }, { animate: false });
  };
  return { api, onResize };
}

export function SlideNavigationDemo() {
  const [scene] = useState(deck);
  const pages = useMemo(() => placedPagesOf(scene), [scene]);
  const [shown, setShown] = useState<PlacedPage>(pages[0]!);
  const ambient = useMemo(() => [createPresentationContribution({ onPage: setShown })], []);
  const layers = useMemo(() => ({ pages: { layer: createPagesLayer(pages, { fill: '#ffffff' }), before: 'scene' as const } }), [pages]);
  const refit = useRefitOnResize(pages);
  const start = useMemo(() => fitViewToPage(pages[0]!, { width: W, height: H }, { x: 0, y: 0, scale: { x: 1, y: 1 } }) ?? undefined, [pages]);
  return (
    <div>
      <DemoStage width={W} height={H}>
        <SceneCanvas
          className="ckd-canvas"
          backgroundFill={{ color: '#2b2b30' }}
          scene={scene}
          ref={refit.api}
          onResize={refit.onResize}
          features={FEATURES}
          layers={layers}
          ambient={ambient}
          {...(start ? { defaultView: start } : {})}
        />
      </DemoStage>
      <p className="ckd-readout" aria-live="polite">Slide {shown.index + 1} of {pages.length}</p>
    </div>
  );
}
