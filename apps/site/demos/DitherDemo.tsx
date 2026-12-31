import { useEffect, useMemo, useRef, useState } from 'react';
import { solid } from '@weasel-js/paint';
import {
  OUTPUT_GRID_KEY, SceneCanvas, useDeviceProfile, useScene, type LayerGroup, type RectPose, type RenderLayer,
} from '@weasel-js/core';
import type { DrawCommand } from '@weasel-js/renderer';
import type { View } from '@weasel-js/geom';
import * as corePresets from '@weasel-js/core/presets';
import {
  dither, deviceGrid, createProtectTexture,
  type DitherMethod, type ProtectTexture,
} from '@weasel-js/dither';
import num from '@weasel-js/theme/numeric.module.css';
import { Field } from '@weasel-js/ui/components/Field';
import { InlineRange } from '@weasel-js/ui/components/InlineRange';
import { Button } from '@weasel-js/ui/components/Button';
import { SegmentedBar } from '@weasel-js/ui/components/Segmented';
import { DemoStage } from './DemoStage';
import { exportPage, marksMask, type Crisp } from './ditherDemoExport';
import {
  DOT_RULE, INITIAL_NODES, PAGE, fitPage, outputGrid, snapGridFor, wholeDots,
  type DitherLayer, type DitherNode, type DitherNodeData,
} from './ditherDemoScene';
import s from './DitherDemo.module.css';

const W = 640;
const H = 300;
const STAGE = { width: W, height: H };

/** The kit's default zoom stops at 8, and 300 dpi opens at 12.5 on a 1× screen. */
const ZOOM_RANGE = { zoom: { min: 0.5, max: 48 }, touchZoom: { min: 0.5, max: 48 } };

type GridChoice = 'screen' | 180 | 300;
/** Where a grid opens: on whole dots for a printer's, the whole page for the screen's. */
const openingView = (grid: GridChoice, dpr: number): View =>
  (grid === 'screen' ? fitPage(STAGE) : wholeDots(outputGrid(grid), STAGE, dpr));

const GRIDS = [
  { value: 'screen' as const, label: 'Screen' },
  { value: 180 as const, label: '180 dpi' },
  { value: 300 as const, label: '300 dpi' },
];
const METHODS: { value: DitherMethod; label: string }[] = [
  { value: 'threshold', label: 'Threshold' },
  { value: 'bayer', label: 'Bayer' },
  { value: 'floyd-steinberg', label: 'Floyd–Steinberg' },
  { value: 'atkinson', label: 'Atkinson' },
];
const CRISP: { value: Crisp; label: string }[] = [
  { value: 'layer', label: 'By layer' },
  { value: 'mask', label: 'By mask' },
  { value: 'off', label: 'Off' },
];
type Snap = 'on' | 'off';
const SNAP: { value: Snap; label: string }[] = [
  { value: 'on', label: 'Snapped to dots' },
  { value: 'off', label: 'As drawn' },
];
/** The screen grid's export: one pixel per point. */
const SCREEN_GRID = { pitch: 1, origin: { x: 0, y: 0 } };
/** How long the settings hold still before an export starts, so a slider drag exports once it pauses. */
const EXPORT_SETTLE_MS = 80;
const LAYERS = [{ id: 'art' as const }, { id: 'marks' as const }];
const labelOf = (m: DitherMethod) => METHODS.find((x) => x.value === m)!.label;

/** The paper, under the scene and outside every layer group, so the dither's
 *  blank can stay transparent and the page still reads as white. */
const PAPER: RenderLayer<unknown> = {
  id: 'dither-paper',
  label: 'Paper',
  draw: (): DrawCommand[] => [{
    kind: 'path',
    path: { kind: 'rect', x: 0, y: 0, width: PAGE.width, height: PAGE.height },
    fill: { paint: { color: '#ffffff' } },
  }],
};

const barcodeWidth = (scene: { nodes: ReadonlyMap<unknown, DitherNode> }) =>
  [...scene.nodes.values()].find((n) => n.data.mark === 'barcode')?.pose.width ?? 0;

export function DitherDemo() {
  // One document as drawn, and the same one keeping its marks on the output grid it holds.
  const asDrawn = useScene<DitherNodeData, DitherLayer, RectPose>({ systemLayers: LAYERS, initial: INITIAL_NODES });
  const onDots = useScene<DitherNodeData, DitherLayer, RectPose>({
    systemLayers: LAYERS, initial: INITIAL_NODES, quantize: DOT_RULE, doc: { [OUTPUT_GRID_KEY]: snapGridFor(180) },
  });
  const [snap, setSnap] = useState<Snap>('on');
  const scene = snap === 'on' ? onDots : asDrawn;
  const version = scene.getVersion();
  const [grid, setGrid] = useState<GridChoice>(180);
  const { dpr: ratio } = useDeviceProfile();
  const [view, setView] = useState<View>(() => openingView(180, ratio));
  // The view the grid last opened at, and for which dpr: unmoved, it opens again when the dpr changes.
  const [opened, setOpened] = useState(() => ({ view, dpr: ratio }));
  if (opened.dpr !== ratio) {
    const reopened = view === opened.view ? openingView(grid, ratio) : opened.view;
    setOpened({ view: reopened, dpr: ratio });
    if (reopened !== opened.view) setView(reopened);
  }
  const pickGrid = (next: GridChoice) => {
    const at = openingView(next, ratio);
    setGrid(next);
    setView(at);
    setOpened({ view: at, dpr: ratio });
    onDots.doc.set(OUTPUT_GRID_KEY, snapGridFor(next));
  };
  const [method, setMethod] = useState<DitherMethod>('bayer');
  const [threshold, setThreshold] = useState(128);
  const [crisp, setCrisp] = useState<Crisp>('layer');

  const printGrid = useMemo(() => (grid === 'screen' ? null : outputGrid(grid)), [grid]);
  const gpuMethod = method === 'threshold' || method === 'bayer' ? method : 'bayer';
  // Both crisp modes keep the marks' quiet zones blank, which on the canvas needs a printer grid.
  const masked = crisp !== 'off' && printGrid !== null;

  // The mask is indexed by dot, so it is the page's size in dots. `undisposed`
  // holds the texture until it is disposed, which the cleanup does before
  // React has rendered `held` away, so a frame in between draws without it.
  const undisposed = useRef<ProtectTexture | null>(null);
  const [held, setHeld] = useState<ProtectTexture | null>(null);
  useEffect(() => {
    if (!masked || !printGrid) return;
    let current = true;
    let made: ProtectTexture | null = null;
    marksMask(scene, printGrid).then(({ mask, width, height }) => createProtectTexture(mask, width, height)).then((t) => {
      if (!current) { t.dispose(); return; }
      made = t;
      undisposed.current = t;
      setHeld(t);
    }, () => {});
    return () => {
      current = false;
      if (undisposed.current === made) undisposed.current = null;
      made?.dispose();
    };
  }, [scene, version, masked, printGrid]);

  const layerGroups = useMemo<LayerGroup[]>(() => {
    const at = (view: View, dpr: number) => (printGrid ? deviceGrid(printGrid, view, dpr) : 'screen' as const);
    const protect = masked && held && undisposed.current === held ? { protect: held } : {};
    if (crisp === 'layer') {
      return [
        { id: 'dither-art', layers: ['scene:art'], effects: (view, dims) => dither({ method: gpuMethod, threshold, grid: at(view, dims.dpr), ...protect }) },
        { id: 'dither-marks', layers: ['scene:marks'], effects: (view, dims) => dither({ method: 'threshold', threshold, grid: at(view, dims.dpr) }) },
      ];
    }
    return [{
      id: 'dither-page',
      layers: ['scene'],
      effects: (view, dims) => dither({
        method: gpuMethod, threshold, grid: at(view, dims.dpr), ...protect,
      }),
    }];
  }, [crisp, gpuMethod, threshold, printGrid, masked, held]);

  const out = useRef<HTMLCanvasElement>(null);
  const [print, setPrint] = useState<{ width: number; height: number } | null>(null);
  useEffect(() => {
    const run = new AbortController();
    const start = setTimeout(() => {
      exportPage(scene, { grid: printGrid ?? SCREEN_GRID, method, threshold, crisp }, run.signal)
        .then((image) => {
          if (run.signal.aborted) return;
          const canvas = out.current;
          const ctx = canvas?.getContext('2d');
          if (!canvas || !ctx) return;
          canvas.width = image.width;
          canvas.height = image.height;
          ctx.putImageData(new ImageData(image.data, image.width, image.height), 0, 0);
          setPrint({ width: image.width, height: image.height });
        })
        .catch(() => {
          if (run.signal.aborted) return;
          setPrint(null);
          const canvas = out.current;
          if (canvas) canvas.width = canvas.height = 0;
        });
    }, EXPORT_SETTLE_MS);
    return () => {
      clearTimeout(start);
      run.abort();
    };
  }, [scene, version, printGrid, method, threshold, crisp]);

  useEffect(() => {
    const style = out.current?.style;
    if (!style) return;
    if (!print) {
      style.removeProperty('--print-w');
      style.removeProperty('--print-h');
      return;
    }
    // One export pixel per device pixel: any other size drops or doubles rows.
    style.setProperty('--print-w', `${print.width / ratio}px`);
    style.setProperty('--print-h', `${print.height / ratio}px`);
  }, [print, ratio]);
  const exported = print ? `${print.width} × ${print.height} px` : null;

  const notes = [
    gpuMethod === method
      ? `Canvas: ${labelOf(method)} on the GPU.`
      : `Canvas: Bayer on the GPU, since ${labelOf(method)} runs on the CPU only; the export uses it.`,
    crisp !== 'off' && !printGrid
      ? 'Keeping the marks\' quiet zones blank needs a printer grid on the canvas, so the canvas protects nothing on the screen grid; the export still does.'
      : '',
    `Barcode: ${barcodeWidth(scene).toFixed(2)} pt wide.`,
  ].filter(Boolean).join(' ');
  const resolution = printGrid ? `${grid} dpi` : '1 px per point';

  return (
    <div className="ckd-demo">
      <DemoStage width={W} height={H}>
        <SceneCanvas
          key={snap}
          features={[corePresets.view]}
          viewport={ZOOM_RANGE}
          defaultActiveTool="hand"
          view={view}
          onViewChange={setView}
          className="ckd-canvas"
          scene={scene}
          backgroundFill={solid('#c9ccd1')}
          layerGroups={layerGroups}
          layers={{ paper: { layer: PAPER, before: 'scene' } }}
        />
      </DemoStage>
      <div className="ckd-controls">
        <div className="ckd-control">
          Grid
          <SegmentedBar items={GRIDS} value={grid} onChange={(v) => { if (v !== null) pickGrid(v); }} aria-label="Grid" size="sm" />
          <Button size="sm" onClick={() => setView(fitPage(STAGE))}>Fit page</Button>
        </div>
        <div className="ckd-control">
          Method
          <SegmentedBar items={METHODS} value={method} onChange={(v) => { if (v) setMethod(v); }} aria-label="Method" size="sm" />
        </div>
        <Field orientation="row" className="ckd-control" label="Keep marks crisp">
          <SegmentedBar items={CRISP} value={crisp} onChange={(v) => { if (v) setCrisp(v); }} size="sm" />
        </Field>
        <Field orientation="row" className="ckd-control" label="Marks">
          <SegmentedBar items={SNAP} value={snap} onChange={(v) => { if (v) setSnap(v); }} size="sm" />
        </Field>
        <Field orientation="row" className="ckd-control" label="Threshold" output={<span className={s.readout}>{threshold}</span>}>
          <InlineRange min={0} max={255} step={1} value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} />
        </Field>
      </div>
      <p className="ckd-hint">{notes}</p>
      <figure className={s.export}>
        <div className={s.pane}>
          <canvas ref={out} className={s.print} aria-label="Exported page" />
        </div>
        <figcaption className={s.caption}>
          Export at {resolution}, {labelOf(method)}
          {exported ? <span className={num.numeric}> · {exported}</span> : null}
        </figcaption>
      </figure>
    </div>
  );
}
