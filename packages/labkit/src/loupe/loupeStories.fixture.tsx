import { sceneToAdapter } from '@weasel-js/core';
import { defineInstrument, f } from '@weasel-js/labkit';
import {
  addLensOps,
  createCloneSource,
  createLabLoupeSources,
  createLensApi,
  createLensRegions,
  createLensScene,
  LensActions,
  LensOverlay,
  type LensRegions,
  LensRegionsContext,
  type LensSettings,
  type LensSources,
  type LoupePoint,
  useFrameSchedule,
  useLabBody,
  useLensFocus,
  useLensRemeasure,
} from '@weasel-js/labkit/loupe';
import { useLatest } from '@weasel-js/react';
import {
  type ReactNode,
  type RefObject,
  useContext,
  useLayoutEffect,
  useMemo,
  useReducer,
  useState,
} from 'react';

// What the loupe stories magnify, and a lab loupe with lenses already parked. Stories only.

const RAMP = ['#e5484d', '#f5a524', '#46a758', '#0091ff', '#8e4ec6'];

/** A 1px grid, a run of single-pixel rules, a ramp of swatches, and eleven-pixel type: illegible at 1:1. */
export function drawDetail(ctx: CanvasRenderingContext2D, zoom: number): void {
  ctx.fillStyle = '#f4f4f5';
  ctx.fillRect(0, 0, 800, 600);
  ctx.strokeStyle = '#c9ccd4';
  ctx.lineWidth = 1 / zoom;
  ctx.beginPath();
  for (let x = 0; x <= 800; x += 20) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 600);
  }
  for (let y = 0; y <= 600; y += 20) {
    ctx.moveTo(0, y);
    ctx.lineTo(800, y);
  }
  ctx.stroke();
  ctx.fillStyle = '#1f2430';
  for (let i = 0; i < 40; i++) ctx.fillRect(80 + i * 2, 90, 1, 70);
  RAMP.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.fillRect(80 + i * 36, 200, 30, 30);
  });
  ctx.fillStyle = '#1f2430';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('eleven pixel type, legible only under the lens', 80, 280);
}

/** An instrument drawing {@link drawDetail} on a `<CanvasStack>`, which declares itself to the lab's loupe. */
export function detailInstrument(name: string, render: () => ReactNode = () => null) {
  return defineInstrument({
    name,
    config: f.schema({}),
    initialState: () => ({}),
    render,
    canvas: {
      initialView: { zoom: 1, pan: { x: 24, y: 24 } },
      layers: [{ id: 'detail', draw: (ctx, { zoom }) => drawDetail(ctx, zoom) }],
    },
    layers: { ids: [{ id: 'detail', label: 'Detail' }] },
  });
}

/** A plain 2D canvas showing {@link drawDetail} at the device's density, sized by its stylesheet. */
export function DetailCanvas({
  canvasRef,
  className = 'lk-story-loupe-canvas',
}: {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  className?: string;
}) {
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawDetail(ctx, 1);
  }, [canvasRef]);
  return <canvas ref={canvasRef} className={className} />;
}

/** A lens to park: its body and reticle centers in lab-body px, and any settings besides the defaults. */
export interface ParkedLens {
  id: string;
  body: LoupePoint;
  reticle: LoupePoint;
  settings?: Partial<LensSettings<null>>;
}

const NO_COMPARISON = () => null;

/**
 * The lab loupe's own wiring (`<LabLoupe>`'s sources, actions and remeasuring) over a lens scene that opens with
 * `lenses` already parked. Mounted as an overlay contribution under `loupe={false}`.
 */
export function ParkedLoupe({ lenses }: { lenses: readonly ParkedLens[] }) {
  const [scene] = useState(() => {
    const s = createLensScene<null>();
    const ops = lenses.flatMap((l) => addLensOps(s, l.id, l, l.settings));
    sceneToAdapter(s).applyOps(ops, 'park');
    return s;
  });
  const { body, bodyRef, frameRef, pointer, attachMarker } = useLabBody();
  const { focus, onFocusLens } = useLensFocus();
  const onFrame = useFrameSchedule();
  const regions = useContext(LensRegionsContext) as LensRegions<null> | null;
  const [clone] = useState(() => createCloneSource<null>({ onFrame }));
  const [sources] = useState<LensSources<null>>(() =>
    createLabLoupeSources(regions ?? createLensRegions<null>(), clone),
  );
  const sourcesRef = useLatest(sources);
  const [api] = useState(() =>
    createLensApi(scene, { body: bodyRef, frame: frameRef, pointer, focus, sources: sourcesRef }),
  );
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const remeasured = useMemo(() => [clone], [clone]);
  useLensRemeasure(remeasured, body, rerender);

  return (
    <>
      <span hidden ref={attachMarker} />
      <LensOverlay scene={scene} sources={sources} onFocusLens={onFocusLens} />
      <LensActions api={api} bodyRef={bodyRef} opposite={NO_COMPARISON} />
    </>
  );
}

/** `<ParkedLoupe>` as the overlay contribution a `<Lab labChrome>` takes. */
export function parkedLoupe(lenses: readonly ParkedLens[]) {
  return {
    id: 'lk-story-parked-loupe',
    region: 'overlay' as const,
    render: () => <ParkedLoupe lenses={lenses} />,
  };
}
