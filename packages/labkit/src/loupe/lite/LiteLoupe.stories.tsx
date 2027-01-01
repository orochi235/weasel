import type { Meta, StoryObj } from '@weasel-js/forge';
import { Lab } from '@weasel-js/labkit';
import {
  createPixelSource,
  LiteLoupe,
  type LiteLoupeProps,
  LOUPE_LITE,
  type LoupeLens,
  type LoupePlaceArgs,
  useFrameSchedule,
} from '@weasel-js/labkit/loupe/lite';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { DetailCanvas, detailInstrument, drawDetail } from '../loupeStories.fixture';
import '../loupe.stories.less';

const meta: Meta<typeof LiteLoupe> = {
  title: 'labkit/Loupe/LiteLoupe',
  component: LiteLoupe,
};
export default meta;

type Story = StoryObj<typeof LiteLoupe>;

const drawn = detailInstrument('Drawn detail');

/** `loupe={LOUPE_LITE}`: one hover lens over the lab, which the trial toolbar's Loupe toggle turns on. No lens
 *  scene, no pinning; the full loupe's module is never loaded. */
export const LabPreset: Story = {
  parameters: { layout: 'fullscreen' },
  render: () => (
    <Lab title="Lite loupe" loupe={LOUPE_LITE} instruments={[drawn]} opening={['Drawn detail']} />
  ),
};

/** A plain canvas under a lite lens that reads its pixels, outside any lab. */
function RawCanvas({
  beside,
  ...props
}: Omit<LiteLoupeProps, 'source' | 'children'> & { beside?: boolean }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const onFrame = useFrameSchedule();
  const [pixels] = useState(() =>
    createPixelSource<unknown>({ source: () => ref.current, onFrame }),
  );
  const placeBeside = useCallback(({ aim }: LoupePlaceArgs) => {
    const canvas = ref.current;
    const diameter = Math.min(200, (canvas?.ownerDocument.defaultView?.innerWidth ?? 640) * 0.35);
    return {
      center: { x: (canvas?.clientWidth ?? 0) + 12 + diameter / 2, y: aim.y },
      shows: aim,
      width: diameter,
      height: diameter,
    };
  }, []);
  return (
    <LiteLoupe source={pixels} hostRef={ref} {...props} place={beside ? placeBeside : props.place}>
      <DetailCanvas
        canvasRef={ref}
        className={beside ? 'lk-story-loupe-canvas lk-story-loupe-beside' : undefined}
      />
    </LiteLoupe>
  );
}

/** `<LiteLoupe>` on a raw canvas, no lab around it: hover to magnify, wheel to change the factor. */
export const OnARawCanvas: Story = {
  render: () => <RawCanvas enabled factor={6} />,
};

/** `place`: the bubble renders out of its host, so a placement can put it beside the canvas instead of on it. */
export const PlacedOutsideItsHost: Story = {
  render: () => <RawCanvas enabled factor={6} beside />,
};

/** The host draws the magnified view itself into the box `onLens` reports; the lens draws only its outline. */
function HollowHost() {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const paint = useCallback((lens: LoupeLens | null) => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const w = Math.round(canvas.clientWidth * dpr);
    const h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawDetail(ctx, 1);
    if (!lens) return;
    ctx.save();
    ctx.beginPath();
    if (lens.shape === 'square')
      ctx.rect(
        lens.center.x - lens.width / 2,
        lens.center.y - lens.height / 2,
        lens.width,
        lens.height,
      );
    else
      ctx.ellipse(lens.center.x, lens.center.y, lens.width / 2, lens.height / 2, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.clearRect(0, 0, w / dpr, h / dpr);
    ctx.translate(lens.center.x, lens.center.y);
    ctx.scale(lens.factor, lens.factor);
    ctx.translate(-lens.shows.x, -lens.shows.y);
    drawDetail(ctx, lens.factor);
    ctx.restore();
  }, []);
  useLayoutEffect(() => paint(null), [paint]);
  return (
    <LiteLoupe hostRef={ref} enabled hollow factor={6} onLens={paint}>
      <canvas ref={ref} className="lk-story-loupe-canvas" />
    </LiteLoupe>
  );
}

/** `hollow`: the host redraws its own content at the lens's factor inside the lens's box, as vector, not pixels. */
export const HollowHostDraws: Story = {
  render: () => <HollowHost />,
};

function PeekAndPick() {
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <div className="lk-story-loupe-column">
      <RawCanvas enabled={false} dropping onPick={setPicked} factor={6} />
      <output>{picked ? `picked ${picked}` : 'nothing picked yet'}</output>
    </div>
  );
}

/** Off, but hold Alt to peek; a click picks the color under the pointer, the eyedropper. */
export const PeekAndEyedropper: Story = {
  render: () => <PeekAndPick />,
};
