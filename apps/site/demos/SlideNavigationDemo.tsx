import { useMemo, useState } from 'react';
import {
  asNodeId, createPagesLayer, createPresentationContribution, createScene, fitViewToPage, HOME_VIEW, placedPagesOf, SceneCanvas,
} from '@weasel-js/core';
import { view } from '@weasel-js/core/presets';
import { solid } from '@weasel-js/paint';
import { createTextPreset, type TextNodeData } from '@weasel-js/text-tools';
import { DemoStage } from './DemoStage';
import { useRefitOnResize } from './useRefitOnResize';

const STAGE = { width: 640, height: 360 };
const FEATURES = [view, createTextPreset({ editor: false })];
const SLIDES = [
  { id: 'title', heading: 'Quarterly review', color: '#3d6bd8' },
  { id: 'growth', heading: 'Growth', color: '#2f9e6e' },
  { id: 'risks', heading: 'Risks', color: '#d8693d' },
  { id: 'next', heading: 'Next steps', color: '#8a4fd8' },
];

/** A paged scene, one page a slide, with the white sheets under it and the view it opens on. */
function deck() {
  const scene = createScene<Partial<TextNodeData>, 'paper'>({
    systemLayers: [{ id: 'paper' }],
    pages: { pages: SLIDES.map(({ id }) => ({ id, width: 320, height: 180 })), layout: { gap: 60 } },
    initial: SLIDES.flatMap(({ id, heading, color }) => {
      const on = { kind: 'mark' as const, layer: 'paper' as const, parent: asNodeId(id) };
      return [
        {
          ...on,
          pose: { x: 24, y: 24, width: 272, height: 40 },
          data: { text: heading, style: { fontSize: 26 }, fill: { paint: solid('#1d1d1f') } },
        },
        { ...on, pose: { x: 24, y: 120, width: 272, height: 20 }, data: { fill: { paint: solid(color) } } },
      ];
    }),
  });
  const pages = placedPagesOf(scene);
  return {
    scene,
    pages,
    layers: { pages: { layer: createPagesLayer(pages, { fill: '#ffffff' }), before: 'scene' as const } },
    start: fitViewToPage(pages[0]!, STAGE, HOME_VIEW) ?? HOME_VIEW,
  };
}

export function SlideNavigationDemo() {
  const [{ scene, pages, layers, start }] = useState(deck);
  const [shown, setShown] = useState(0);
  const ambient = useMemo(() => [createPresentationContribution({ onPage: (page) => setShown(page.index) })], []);
  const refit = useRefitOnResize(pages, STAGE);
  return (
    <div>
      <DemoStage {...STAGE}>
        <SceneCanvas
          className="ckd-canvas"
          backgroundFill={{ color: '#2b2b30' }}
          scene={scene}
          ref={refit.api}
          onResize={refit.onResize}
          features={FEATURES}
          layers={layers}
          ambient={ambient}
          defaultView={start}
        />
      </DemoStage>
      <p className="ckd-readout" aria-live="polite">Slide {shown + 1} of {pages.length}</p>
    </div>
  );
}
