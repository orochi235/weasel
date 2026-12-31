import { useMemo, useState } from 'react';
import {
  CustomLayer, FunctionLayer, LayeredCurveEditor, functionLayerState, type CurveLayer, type FunctionLayerState,
} from '@weasel-js/ui/components/CurveEditor';
import { Field } from '@weasel-js/ui/components/Field';
import { InlineRange } from '@weasel-js/ui/components/InlineRange';
import s from './LayeredCurveDemo.module.css';
import { clamp, lerp } from '@weasel-js/geom';
import { isPrimaryPress } from '@weasel-js/gestures';

/**
 * The profile of a beveled rim, as two curves on one plot: the bevel covers x ∈ [0, b] and the spline x ∈ [b, 1].
 * They meet at the seam b, which a third layer draws as a handle.
 */

const SEAM_MIN = 0.05, SEAM_MAX = 0.95;
const BEVEL_FILL = { side: 'below' } as const;

// ─── the seam's handle (custom layer) ──────────────────────────────

interface PartitionState { x: number }

const HANDLE = { w: 10, h: 28 };
const HANDLE_SLOP = 4;

export function createPartitionLayer(): CurveLayer<PartitionState> {
  return {
    id: 'partition',
    render(state, ctx) {
      const { x } = ctx.toPlot({ x: state.x, y: 0 });
      const h = ctx.plotSize.height;
      const stroke = ctx.active ? 'rgba(20,20,20,0.85)' : 'rgba(50,50,50,0.55)';
      return (
        <g>
          <line x1={x} x2={x} y1={0} y2={h} stroke={stroke} strokeDasharray="5 4" strokeWidth={1.5} />
          <rect
            x={x - HANDLE.w / 2} y={h / 2 - HANDLE.h / 2}
            width={HANDLE.w} height={HANDLE.h} rx={2}
            fill={stroke}
            className={s.handle}
            data-anchor-index="partition"
          />
        </g>
      );
    },
    hitTest(state, plot, ctx) {
      // Only the drawn handle: the seam's own line carries both curves' end anchors, which must stay draggable.
      const { x } = ctx.toPlot({ x: state.x, y: 0 });
      const onHandle = Math.abs(plot.x - x) <= HANDLE.w / 2 + HANDLE_SLOP
        && Math.abs(plot.y - ctx.plotSize.height / 2) <= HANDLE.h / 2 + HANDLE_SLOP;
      return onHandle ? { kind: 'handle' } : null;
    },
    onPointerDown(state, _hit, e, _ctx, { model: pressed }) {
      if (!isPrimaryPress(e)) return;
      // The handle keeps its place under the pointer, wherever on it the press landed.
      const offset = state.x - pressed.x;
      return { onMove: (_state, model) => ({ x: clamp(model.x + offset, SEAM_MIN, SEAM_MAX) }) };
    },
  };
}

const PARTITION = createPartitionLayer();

// ─── consumer ──────────────────────────────────────────────────────

/** `state` with its points stretched onto x from `lo` to `hi`, so a seam moved and moved back leaves them where they were. */
function stretchedTo(state: FunctionLayerState, lo: number, hi: number): FunctionLayerState {
  const from = state.points[0].x;
  const span = state.points.at(-1)!.x - from;
  return { ...state, points: state.points.map((p) => ({ ...p, x: lerp(lo, hi, (p.x - from) / span) })) };
}

/** `state` with its anchor at `index` raised or lowered to `y`. */
const withY = (state: FunctionLayerState, index: number, y: number): FunctionLayerState =>
  ({ ...state, points: state.points.map((p, i) => (i === index ? { ...p, y } : p)) });

export function LayeredCurveDemo() {
  const [b, setB] = useState(0.25);
  const [bevel, setBevel] = useState(() => functionLayerState([{ x: 0, y: 0 }, { x: 0.1, y: 0.55 }, { x: 0.25, y: 0.78 }]));
  const [spline, setSpline] = useState(() => functionLayerState([
    { x: 0.25, y: 0.78 }, { x: 0.5, y: 0.55 }, { x: 0.85, y: 0.35 }, { x: 1, y: 0.2 },
  ]));
  const bevelClamp = useMemo(() => [0, b] as const, [b]);
  const splineClamp = useMemo(() => [b, 1] as const, [b]);
  const partition = useMemo(() => ({ x: b }), [b]);

  const moveSeam = (next: number) => {
    setB(next);
    setBevel((prev) => stretchedTo(prev, 0, next));
    setSpline((prev) => stretchedTo(prev, next, 1));
  };
  // The curves stay joined because each edit to one writes the seam's height to the other.
  const editBevel = (next: FunctionLayerState) => {
    setBevel(next);
    setSpline((prev) => withY(prev, 0, next.points.at(-1)!.y));
  };
  const editSpline = (next: FunctionLayerState) => {
    setSpline(next);
    setBevel((prev) => withY(prev, prev.points.length - 1, next.points[0].y));
  };

  return (
    <div className={s.demo}>
      <Field orientation="row" className={s.control} label="bevel width (b):" output={<span className={s.readout}>{b.toFixed(2)}</span>}>
        <InlineRange
          min={SEAM_MIN}
          max={SEAM_MAX}
          step={0.01}
          value={b}
          onChange={(e) => moveSeam(Number(e.currentTarget.value))}
          className={s.slider}
        />
      </Field>
      <LayeredCurveEditor width={640} height={380} grid={{ divisions: 4 }} className={s.editor}>
        <FunctionLayer
          id="bevel" endpoints="pinned-x" constrain="function" minPoints={2}
          fill={BEVEL_FILL} xClamp={bevelClamp} state={bevel} onInput={editBevel}
        />
        <FunctionLayer
          id="spline" endpoints="pinned-x" constrain="function" minPoints={2}
          xClamp={splineClamp} state={spline} onInput={editSpline}
        />
        <CustomLayer layer={PARTITION} state={partition} onInput={(next) => moveSeam(next.x)} />
      </LayeredCurveEditor>
    </div>
  );
}
