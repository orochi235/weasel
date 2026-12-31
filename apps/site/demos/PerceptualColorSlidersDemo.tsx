import { useMemo, useState } from 'react';
import { chromaAt, hexToRgba, oklchDegToHex, type ChromaCurve } from '@weasel-js/paint';
import { Slider, type Thumb } from '@weasel-js/ui/components/Slider';
import { SegmentedBar, type SegmentedBarItem } from '@weasel-js/ui/components/Segmented';
import { Field } from '@weasel-js/ui/components/Field';
import { paintGradientTrack } from '@weasel-js/ui/paint-gradient-track';
import { SceneCanvas, useScene } from '@weasel-js/core';
import { polygonFromPoints } from '@weasel-js/geom';
import type { Dims, RenderLayer } from '@weasel-js/core';
import { linearScale } from '@weasel-js/scale';
import s from './PerceptualColorSlidersDemo.module.css';
import { DemoStage } from './DemoStage';

type CThumb = Thumb & { key: 'cTop' | 'cPeak' | 'cBot' };

/** How far the L and chroma thumbs may slide. */
type BoundsMode = 'unconstrained' | 'default' | 'conservative';
const BOUNDS_MODES: SegmentedBarItem<BoundsMode>[] = [
  { value: 'unconstrained', label: 'unconstrained' },
  { value: 'default', label: 'default' },
  { value: 'conservative', label: 'conservative' },
];
type ChromaBounds = { cTop: [number, number]; cPeak: [number, number]; cBot: [number, number] };
type LBounds = { dark: [number, number]; light: [number, number] };

const CHROMA_BOUNDS: Record<BoundsMode, ChromaBounds> = {
  unconstrained: { cTop: [0, 0.22], cPeak: [0, 0.22], cBot: [0, 0.22] },
  default:       { cTop: [0, 0.06], cPeak: [0, 0.22], cBot: [0, 0.10] },
  conservative:  { cTop: [0, 0.03], cPeak: [0, 0.11], cBot: [0, 0.05] },
};

/** Near black and white sRGB holds very little chroma, so the tighter modes keep the L thumbs out of those zones. */
const L_BOUNDS: Record<BoundsMode, LBounds> = {
  unconstrained: { dark: [0,    1], light: [0, 1]    },
  default:       { dark: [0.05, 1], light: [0, 0.97] },
  conservative:  { dark: [0.15, 1], light: [0, 0.90] },
};

interface RampParams {
  hue: number;
  /** The curve as the ramp evaluates it, from {@link effectiveCurve}. */
  curve: ChromaCurve;
}

/** Index → L. 0 → lightest, 1000 → darkest. */
function lAtIndex(idx: number, lRange: [number, number]): number {
  const t = Math.max(0, Math.min(1, idx / 1000));
  return lRange[1] - t * (lRange[1] - lRange[0]);
}

/** The lightness the chroma peak sits at, while the L range holds it. */
const PEAK_L = 0.65;

/**
 * The one curve the swatches, the hue track, and the diagram all read: one chroma per lightness. While
 * the range strictly holds {@link PEAK_L} the peak sits there with its own chroma; otherwise it lands on
 * an end and takes that end's chroma, since `chromaAt` answers with the end's chroma there. A collapsed
 * range is one lightness, at the `cBot` `chromaAt` returns for it.
 */
export function effectiveCurve(lRange: [number, number], chroma: { cTop: number; cPeak: number; cBot: number }): ChromaCurve {
  const [lo, hi] = lRange;
  const { cBot, cPeak, cTop } = chroma;
  if (lo >= hi) return { lRange, midL: lo, cBot, cPeak: cBot, cTop: cBot };
  if (PEAK_L <= lo) return { lRange, midL: lo, cBot, cPeak: cBot, cTop };
  if (PEAK_L >= hi) return { lRange, midL: hi, cBot, cPeak: cTop, cTop };
  return { lRange, midL: PEAK_L, cBot, cPeak, cTop };
}

/** The diagram's B, P, and T points, in lightness order. */
export function plottedPoints(curve: ChromaCurve): { label: 'B' | 'P' | 'T'; L: number; C: number }[] {
  return [
    { label: 'B', L: curve.lRange[0], C: curve.cBot },
    { label: 'P', L: curve.midL, C: curve.cPeak },
    { label: 'T', L: curve.lRange[1], C: curve.cTop },
  ];
}

function colorAtIndex(idx: number, p: RampParams): string {
  const L = lAtIndex(idx, p.curve.lRange);
  return oklchDegToHex(L, chromaAt(L, p.curve), p.hue);
}

function OutputSwatchRow({ indices, params }: { indices: number[]; params: RampParams }) {
  return (
    <div className={s.swatches}>
      {indices.map((idx, i) => {
        const color = colorAtIndex(idx, params);
        const L = lAtIndex(idx, params.curve.lRange);
        const labelColor = L > 0.55 ? 'rgba(0,0,0,0.7)' : 'rgba(255,255,255,0.85)';
        return (
          <div key={i} className={s.swatch} style={{ background: color, color: labelColor }}>
            {idx}
          </div>
        );
      })}
    </div>
  );
}

const DIAGRAM_W = 512;
const DIAGRAM_H = 352;
const DIAGRAM_PAD = { l: 28, r: 12, t: 24, b: 28 };
const MAX_C = 0.22;

/** The plot's box and its L → x and C → y scales, for a diagram `size` big. */
function plotIn(size: Dims) {
  const plotW = size.width - DIAGRAM_PAD.l - DIAGRAM_PAD.r;
  const plotH = size.height - DIAGRAM_PAD.t - DIAGRAM_PAD.b;
  return {
    plotW,
    plotH,
    xAt: linearScale({ domain: [0, 1], range: [DIAGRAM_PAD.l, DIAGRAM_PAD.l + plotW] }).position,
    yAt: linearScale({ domain: [0, MAX_C], range: [DIAGRAM_PAD.t + plotH, DIAGRAM_PAD.t] }).position,
  };
}

/** The curve on a canvas, filled between its points' own colors by `vertexColors`, under an SVG of its frame and marks. */
function ChromaCurveDiagram({ params, bounds }: { params: RampParams; bounds: ChromaBounds }) {
  const { curve, hue } = params;
  const points = useMemo(() => {
    const thumbBounds = { B: bounds.cBot, P: bounds.cPeak, T: bounds.cTop };
    return plottedPoints(curve).map((p) => ({ ...p, color: oklchDegToHex(p.L, p.C, hue), bounds: thumbBounds[p.label] }));
  }, [curve, hue, bounds]);

  const layer: RenderLayer<unknown> = useMemo(() => ({
    id: 'chroma-curve-fill',
    label: 'Chroma curve (vertex colors)',
    draw: (_data, _view, dims) => {
      const { xAt, yAt } = plotIn(dims);
      return [{
        kind: 'path',
        path: polygonFromPoints(points.map(p => ({ x: xAt(p.L), y: yAt(p.C) }))),
        // The fill multiplies the vertex colors, so white leaves them as they are.
        fill: { paint: { color: '#fff' } },
        vertexColors: points.flatMap(p => hexToRgba(p.color)),
      }];
    },
  }), [points]);

  const scene = useScene({ systemLayers: [{ id: 'default' }] });

  const [size, setSize] = useState<Dims>({ width: DIAGRAM_W, height: DIAGRAM_H });
  const { plotW, plotH, xAt, yAt } = plotIn(size);

  return (
    <DemoStage width={DIAGRAM_W} height={DIAGRAM_H} className={s.diagram}>
      <SceneCanvas
        className="ckd-canvas"
        scene={scene}
        onResize={setSize}
        layers={{ curve: { layer, after: 'scene' } }}
      />
      <svg width={size.width} height={size.height} className={s.overlay}>
        {/* Plot frame */}
        <rect x={DIAGRAM_PAD.l} y={DIAGRAM_PAD.t} width={plotW} height={plotH} fill="none" stroke="var(--wzl-border)" />
        {/* Y gridlines */}
        {[0.05, 0.10, 0.15, 0.20].map(c => (
          <line key={c} x1={DIAGRAM_PAD.l} y1={yAt(c)} x2={DIAGRAM_PAD.l + plotW} y2={yAt(c)} stroke="rgba(255,255,255,0.07)" />
        ))}
        {/* X marker at midL */}
        <line x1={xAt(curve.midL)} y1={DIAGRAM_PAD.t} x2={xAt(curve.midL)} y2={DIAGRAM_PAD.t + plotH} stroke="rgba(255,255,255,0.10)" strokeDasharray="2 3" />
        {/* How far each point's chroma thumb may slide */}
        {points.map((p, i) => {
          const x = xAt(p.L);
          const yTop = yAt(p.bounds[1]);
          const yBot = yAt(p.bounds[0]);
          const tail = 4;
          return (
            <g key={`range-${i}`} stroke="rgba(255,255,255,0.35)" strokeWidth={1}>
              <line x1={x} y1={yTop} x2={x} y2={yBot} strokeDasharray="2 2" />
              <line x1={x - tail} y1={yTop} x2={x + tail} y2={yTop} />
              <line x1={x - tail} y1={yBot} x2={x + tail} y2={yBot} />
            </g>
          );
        })}
        {/* Curve outline */}
        <polyline points={points.map(p => `${xAt(p.L)},${yAt(p.C)}`).join(' ')} fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth={1.25} />
        {/* Control points */}
        {points.map((p, i) => (
          <g key={i}>
            <circle cx={xAt(p.L)} cy={yAt(p.C)} r={5} fill={p.color} stroke="var(--wzl-fg)" strokeWidth={1.5} />
            <text x={xAt(p.L)} y={yAt(p.C) - 9} fontSize={10} fontFamily="ui-monospace, monospace" fill="var(--wzl-fg-muted)" textAnchor="middle">{p.label}</text>
          </g>
        ))}
        {/* Axis labels */}
        <text x={DIAGRAM_PAD.l} y={size.height - 8} fontSize={10} fontFamily="ui-monospace, monospace" fill="var(--wzl-fg-subtle)">L: 0</text>
        <text x={DIAGRAM_PAD.l + plotW} y={size.height - 8} fontSize={10} fontFamily="ui-monospace, monospace" fill="var(--wzl-fg-subtle)" textAnchor="end">1</text>
        <text x={8} y={DIAGRAM_PAD.t + plotH / 2} fontSize={10} fontFamily="ui-monospace, monospace" fill="var(--wzl-fg-subtle)" transform={`rotate(-90 8 ${DIAGRAM_PAD.t + plotH / 2})`} textAnchor="middle">C</text>
      </svg>
    </DemoStage>
  );
}

export function PerceptualColorSlidersDemo() {
  const [hue, setHue] = useState(200);

  const [lRange, setLRange] = useState<[number, number]>([0.16, 0.97]);
  const [chroma, setChroma] = useState({ cTop: 0.04, cPeak: 0.16, cBot: 0.08 });

  const [indices, setIndices] = useState<number[]>([25, 50, 100, 200, 300, 400, 500, 600, 700, 800, 900]);

  const [boundsMode, setBoundsMode] = useState<BoundsMode>('default');
  const chromaBounds = CHROMA_BOUNDS[boundsMode];
  const lBounds = L_BOUNDS[boundsMode];

  // Tightening the mode clamps the current values to keep thumbs in bounds;
  // loosening it leaves them where they are.
  const changeBoundsMode = (mode: BoundsMode) => {
    const l = L_BOUNDS[mode];
    const c = CHROMA_BOUNDS[mode];
    setBoundsMode(mode);
    setLRange(prev => {
      const dark = Math.max(prev[0], l.dark[0]);
      const light = Math.min(Math.max(prev[1], dark), l.light[1]);
      return [Math.min(dark, light), light];
    });
    setChroma(prev => ({
      cTop:  Math.min(prev.cTop,  c.cTop[1]),
      cPeak: Math.min(prev.cPeak, c.cPeak[1]),
      cBot:  Math.min(prev.cBot,  c.cBot[1]),
    }));
  };

  const curve = useMemo(() => effectiveCurve(lRange, chroma), [lRange, chroma]);
  const { midL } = curve;
  const params: RampParams = { hue, curve };

  return (
    <div className={s.demo}>
      <div className={s.sliders}>
        <OutputSwatchRow indices={indices} params={params} />

        <Field label="Hue">
          <Slider
            min={0} max={360} step={1}
            thumbs={[{ value: hue }]}
            onInput={ts => setHue(ts[0].value)}
            readoutPlacement="inline-after"
            renderReadout={t => `${t.value}°`}
            renderTrack={paintGradientTrack({ gradient: t => oklchDegToHex(midL, chromaAt(midL, curve), t * 360) })}
          />
        </Field>

        <Field label="Lightness range">
          <Slider
            min={0} max={1} step={0.005}
            constraint="ordered"
            thumbs={[
              { value: lRange[0], label: '↓', shape: 'notched', bounds: lBounds.dark  },
              { value: lRange[1], label: '↑', shape: 'notched', bounds: lBounds.light },
            ]}
            onInput={ts => setLRange([ts[0].value, ts[1].value])}
            readoutPlacement="below-thumb"
            renderTrack={paintGradientTrack({
              gradient: t => oklchDegToHex(t, 0, 0),
              activeRange: lRange,
            })}
          />
        </Field>

        <Field label="Chroma at the top, peak, and bottom">
          <Slider<CThumb>
            min={0} max={MAX_C} step={0.005}
            thumbs={[
              { value: chroma.cTop,  label: 'T', key: 'cTop',  bounds: chromaBounds.cTop  },
              { value: chroma.cPeak, label: 'P', key: 'cPeak', bounds: chromaBounds.cPeak },
              { value: chroma.cBot,  label: 'B', key: 'cBot',  bounds: chromaBounds.cBot  },
            ]}
            onInput={ts => {
              const next = { ...chroma };
              for (const t of ts) next[t.key] = t.value;
              setChroma(next);
            }}
            readoutPlacement="below-thumb"
            renderTrack={paintGradientTrack({
              gradient: t => oklchDegToHex(midL, t * MAX_C, hue),
            })}
          />
        </Field>

        <Field label="Swatches" output={indices.join(', ')}>
          <Slider
            min={0} max={1000} step={1}
            constraint="ordered"
            thumbs={indices.map(value => ({ value }))}
            onInput={ts => setIndices(ts.map(t => t.value))}
            onAddThumb={value => ({ value })}
            onRemoveThumb={() => true}
            allowShiftAll
            renderTrack={paintGradientTrack({ gradient: t => colorAtIndex(t * 1000, params) })}
          />
        </Field>
      </div>

      <div className={s.side}>
        <h3 className={s.sideTitle}>Chroma by lightness</h3>
        <SegmentedBar
          className={s.boundsMode}
          items={BOUNDS_MODES}
          value={boundsMode}
          onChange={(m) => m && changeBoundsMode(m)}
          aria-label="How far the thumbs may slide"
          size="sm"
        />
        <ChromaCurveDiagram params={params} bounds={chromaBounds} />
      </div>
    </div>
  );
}
