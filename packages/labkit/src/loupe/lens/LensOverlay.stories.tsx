import { sceneToAdapter } from '@weasel-js/core';
import { ActionsProvider, useActionsRegistry } from '@weasel-js/routing/react';
import type { Meta, StoryObj } from '@weasel-js/forge';
import { defineInstrument, f, Lab } from '@weasel-js/labkit';
import {
  addLensOps,
  type CanvasSource,
  createCanvasSource,
  createFullLoupe,
  createLensScene,
  createPixelSource,
  LensOverlay,
  LensRegion,
  type LensSources,
  useFrameSchedule,
} from '@weasel-js/labkit/loupe';
import { useCallback, useEffect, useRef, useState } from 'react';
import { DetailCanvas, detailInstrument } from '../loupeStories.fixture';
import { createLensActions } from './lensActionDefs';
import { createLensApi } from './lensApi';
import '../loupe.stories.less';

const meta: Meta<typeof LensOverlay> = {
  title: 'labkit/Loupe/LensOverlay',
  component: LensOverlay,
  parameters: { layout: 'fullscreen' },
};
export default meta;

type Story = StoryObj<typeof LensOverlay>;

const drawn = detailInstrument('Drawn detail');

// Lab-body px: the reticle sits on the stack's single-pixel rules, the bodies to their right.
const RULES = { x: 465, y: 205 };

/** A lens parked at 8× over a `<CanvasStack>`: the stack re-runs its layers through the lens's camera, so the
 *  one-pixel rules stay sharp edges rather than blurred blocks. */
export const OverCanvasStack: Story = {
  render: () => (
    <Lab
      title="Sharp at 8×"
      loupe={createFullLoupe({
        lenses: [{ id: 'a', body: { x: 700, y: 420 }, reticle: RULES, settings: { factor: 8 } }],
      })}
      instruments={[drawn]}
      opening={['Drawn detail']}
    />
  ),
};

/** Two lenses parked on the same rules at 8×, one Live and one Pixels: the stack's layers re-run beside its
 *  presented pixels enlarged. */
export const TwoLensesCompared: Story = {
  render: () => (
    <Lab
      title="Live beside Pixels"
      loupe={createFullLoupe({
        lenses: [
          { id: 'live', body: { x: 600, y: 440 }, reticle: RULES, settings: { factor: 8 } },
          {
            id: 'pixels',
            body: { x: 790, y: 440 },
            reticle: RULES,
            settings: { factor: 8, source: 'pixels' },
          },
        ],
      })}
      instruments={[drawn]}
      opening={['Drawn detail']}
    />
  ),
};

const written = defineInstrument({
  name: 'Written detail',
  config: f.schema({}),
  initialState: () => ({}),
  render: () => (
    <div className="lk-story-loupe-stage">
      {Array.from({ length: 16 }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: fixed-length ruler, no identity
        <p key={i} className="lk-story-loupe-line">
          {String(i).padStart(3, '0')} the quick brown fox jumps over the lazy dog — 0123456789
        </p>
      ))}
    </div>
  ),
});

/** Turn on the trial toolbar's Loupe and hover the trial, or hold F2 while moving over it. With no region declared,
 *  the lens shows a copy of the trial through the clone source. */
export const OverPlainDom: Story = {
  render: () => <Lab title="Plain DOM" instruments={[written]} opening={['Written detail']} />,
};

/** Fills the canvas with one-device-pixel stripes beside five color bands, by scissored clears. */
function drawStripes(gl: WebGLRenderingContext): void {
  const canvas = gl.canvas as HTMLCanvasElement;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(canvas.clientWidth * dpr);
  canvas.height = Math.round(canvas.clientHeight * dpr);
  const w = canvas.width;
  const h = canvas.height;
  gl.viewport(0, 0, w, h);
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(0, 0, w, h);
  gl.clearColor(0.96, 0.96, 0.97, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.clearColor(0.12, 0.14, 0.19, 1);
  for (let x = 0; x < w / 2; x += 2) {
    gl.scissor(x, 0, 1, h);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  const bands = [
    [0.9, 0.28, 0.3],
    [0.96, 0.65, 0.14],
    [0.27, 0.65, 0.35],
    [0, 0.57, 1],
    [0.56, 0.31, 0.78],
  ];
  const band = w / 2 / bands.length;
  bands.forEach(([r, g, b], i) => {
    gl.scissor(Math.round(w / 2 + i * band), 0, Math.ceil(band), h);
    gl.clearColor(r, g, b, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
  });
  gl.disable(gl.SCISSOR_TEST);
}

/** A WebGL canvas made without `preserveDrawingBuffer`, drawn on demand: its source asks for a redraw when a lens
 *  starts reading, and captures right after each one. */
function ForeignGl() {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const [source, setSource] = useState<CanvasSource | null>(null);
  useEffect(() => {
    const gl = ref.current?.getContext('webgl', { antialias: false });
    if (!gl) return;
    const made: CanvasSource = createCanvasSource(gl, {
      requestRedraw: () => {
        drawStripes(gl);
        made.capture();
      },
    });
    drawStripes(gl);
    made.capture();
    setSource(made);
  }, []);
  return (
    <LensRegion source={source ?? undefined} className="lk-story-loupe-box">
      <canvas ref={ref} className="lk-story-loupe-gl" />
    </LensRegion>
  );
}

const foreign = defineInstrument({
  name: 'Foreign WebGL',
  config: f.schema({}),
  initialState: () => ({}),
  render: () => <ForeignGl />,
});

/** A WebGL canvas the lab knows nothing about, whose buffer is gone once composited. Its `<LensRegion source>`
 *  captures each frame for the lens. Turn on the toolbar's Loupe and hover the canvas, or hold F2 while moving
 *  over it. */
export const OverForeignWebGl: Story = {
  render: () => <Lab title="Foreign WebGL" instruments={[foreign]} opening={['Foreign WebGL']} />,
};

/** `loupe={false}`: the lab mounts no loupe, so the toolbar offers no Loupe toggle and F2 opens nothing. */
export const NoLoupe: Story = {
  render: () => (
    <Lab title="No loupe" loupe={false} instruments={[drawn]} opening={['Drawn detail']} />
  ),
};

/** A lens host with no lab around it: `container` is the positioned box the lenses cover, and the overlay paints
 *  into a canvas of its own there. The parked lens shows the plain canvas's pixels at 8×. */
function Surfaceless() {
  const registry = useActionsRegistry();
  const body = useRef<HTMLElement | null>(null);
  const pointer = useRef<null>(null);
  const focus = useRef<string | null>('a');
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onFrame = useFrameSchedule();
  const [sources] = useState<LensSources<null>>(() => ({
    pixels: createPixelSource<null>({ source: () => canvasRef.current, onFrame }),
  }));
  const [scene] = useState(() => {
    const s = createLensScene<null>();
    const ops = addLensOps(
      s,
      'a',
      { body: { x: 460, y: 160 }, reticle: { x: 150, y: 125 } },
      { source: 'pixels', factor: 8 },
    );
    sceneToAdapter(s).applyOps(ops, 'park');
    return s;
  });
  const sourcesRef = useRef(sources);
  const attach = useCallback((element: HTMLDivElement | null) => {
    body.current = element;
    setContainer(element);
  }, []);
  useEffect(() => {
    if (!registry) return;
    const api = createLensApi(scene, { body, pointer, focus, sources: sourcesRef });
    const release = createLensActions(api, { opposite: () => null }).map(registry.register);
    return () => {
      for (const off of release) off();
      api.dispose();
    };
  }, [registry, scene]);
  return (
    <div ref={attach} className="lk-story-loupe-host">
      <DetailCanvas canvasRef={canvasRef} />
      <LensOverlay scene={scene} sources={sources} container={container} />
    </div>
  );
}

export const WithoutALab: Story = {
  render: () => (
    <ActionsProvider>
      <Surfaceless />
    </ActionsProvider>
  ),
};
