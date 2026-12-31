import { createScene, type RectPose, type SceneNode, SceneViewCanvas } from '@weasel-js/core';
import type { DrawCommand } from '@weasel-js/renderer';
import type { View } from '@weasel-js/geom';
import type { Meta, StoryObj } from '@weasel-js/forge';
import { defineInstrument, f, Lab, type ViewTransform2D } from '@weasel-js/labkit';
import { LensRegion } from '@weasel-js/labkit/loupe';
import { useRef } from 'react';
import { DetailCanvas, detailInstrument } from '../loupeStories.fixture';
import '../loupe.stories.less';

const meta: Meta<typeof LensRegion> = {
  title: 'labkit/Loupe/LensRegion',
  component: LensRegion,
  parameters: { layout: 'fullscreen' },
};
export default meta;

type Story = StoryObj<typeof LensRegion>;

// Each story is a lab with the default loupe: turn on the trial toolbar's Loupe and hover the region, or hold F2 while moving over it.

interface Swatch {
  color: string;
}

/** A bare core scene: a run of one-pixel bars and a few swatches. */
const SCENE = (() => {
  const s = createScene<Swatch, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  s.batch('seed', () => {
    for (let i = 0; i < 30; i++)
      s.add({
        kind: 'mark',
        layer: 'main',
        data: { color: '#1f2430' },
        pose: { x: 20 + i * 2, y: 20, width: 1, height: 60 },
      });
    ['#e5484d', '#46a758', '#0091ff'].forEach((color, i) => {
      s.add({
        kind: 'mark',
        layer: 'main',
        data: { color },
        pose: { x: 20 + i * 36, y: 100, width: 30, height: 30 },
      });
    });
  });
  return s;
})();

const drawSwatch = (node: SceneNode<Swatch, 'main', RectPose>, pose: RectPose): DrawCommand[] => [
  {
    kind: 'path',
    path: { kind: 'rect', x: pose.x, y: pose.y, width: pose.width, height: pose.height },
    fill: { paint: { kind: 'solid', color: node.data.color } },
  },
];

const SCENE_VIEW: View = { x: 24, y: 24, scale: { x: 1, y: 1 } };

const scened = defineInstrument({
  name: 'Bare scene',
  config: f.schema({}),
  initialState: () => ({}),
  render: () => (
    <LensRegion
      sceneView={{ scene: SCENE, view: SCENE_VIEW, drawOne: drawSwatch }}
      className="lk-story-loupe-box"
    >
      <SceneViewCanvas scene={SCENE} view={SCENE_VIEW} drawOne={drawSwatch} />
    </LensRegion>
  ),
});

/** `sceneView`: a lens over a bare `@weasel-js/core` scene re-renders it through a zoomed view, so the one-pixel
 *  bars stay sharp. */
export const SceneViewSource: Story = {
  render: () => <Lab title="sceneView" instruments={[scened]} opening={['Bare scene']} />,
};

const IDENTITY: ViewTransform2D = { zoom: 1, pan: { x: 0, y: 0 } };

/** The whole DOM content, and the whole of what its lens draws: the same component through the lens's camera. */
function Card({ view }: { view: ViewTransform2D }) {
  // The camera is the lens's, per frame; there is no class for it.
  const style = { transform: `translate(${view.pan.x}px, ${view.pan.y}px) scale(${view.zoom})` };
  return (
    <div className="lk-story-loupe-stage" style={style}>
      {Array.from({ length: 12 }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: fixed-length ruler, no identity
        <p key={i} className="lk-story-loupe-line">
          {String(i).padStart(3, '0')} the quick brown fox jumps over the lazy dog — 0123456789
        </p>
      ))}
    </div>
  );
}

const rendered = defineInstrument({
  name: 'Rendered card',
  config: f.schema({}),
  initialState: () => ({}),
  render: () => (
    <LensRegion render={({ view }) => <Card view={view} />} className="lk-story-loupe-box">
      <Card view={IDENTITY} />
    </LensRegion>
  ),
});

/** `render`: a lens over the card draws the card again at its camera, so the type is crisp, not a copy enlarged. */
export const RenderSource: Story = {
  render: () => <Lab title="render" instruments={[rendered]} opening={['Rendered card']} />,
};

function PlainCanvas() {
  const ref = useRef<HTMLCanvasElement | null>(null);
  return (
    <LensRegion source={() => ref.current}>
      <DetailCanvas canvasRef={ref} />
    </LensRegion>
  );
}

const plain = defineInstrument({
  name: 'Plain canvas',
  config: f.schema({}),
  initialState: () => ({}),
  render: () => <PlainCanvas />,
});

/** `source`: a lens over a canvas the lab did not draw enlarges its pixels, hard-edged. */
export const PixelsOfACanvas: Story = {
  render: () => <Lab title="source" instruments={[plain]} opening={['Plain canvas']} />,
};

const vector = detailInstrument('Vector');
const pixel = detailInstrument('Pixel', () => (
  <LensRegion mode="pixel" className="lk-story-loupe-fill" />
));

/** `mode: 'pixel'` beside the stack's own vector: the same drawing in two trials, the second declaring a pixel
 *  region over its stack. A Live lens over the first re-runs the layers; over the second it enlarges the pixels. */
export const PixelModeBesideVector: Story = {
  render: () => (
    <Lab title="mode: 'pixel'" instruments={[vector, pixel]} opening={['Vector', 'Pixel']} />
  ),
};
