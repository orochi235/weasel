import { type Tool } from '@weasel-js/core';
import {
  ActionsProvider, ActiveToolContextProvider, DepRegistryProvider, useAction, useActionsRegistry, useGestureDispatcher,
} from '@weasel-js/routing/react';
import { trimNumber } from '@weasel-js/geom';
import { useLatest } from '@weasel-js/react';
import { type KeyboardEvent, type RefObject, useEffect, useMemo, useRef, useState } from 'react';
import { type SplineEditorInput, splineEditorActions, weighable } from './splineActions';
import type { SplineAnchor, SplineMode } from './splineAnchors';
import {
  ANCHOR_LABEL_SIZE, anchorLabelAt, dotRadius, DOT_STROKE, heldR, maxAngle, polarPoint, sampleCurve, viewBoxOf,
} from './splineGeometry';
import { toViewBox, useAnchorTouchClaim } from './splineInput';
import { anchorKeyEdit } from './splineKeys';
import s from './OctantSplineEditor.module.css';

const RINGS = [10, 20, 30, 40, 50, 60, 70];
const RAY_LENGTH = 75;

const NO_TOOLS: ReadonlyMap<string, Tool> = new Map();
const CHANNELS = { pointer: true, wheel: true, contextMenu: true, hover: false, pinch: false, ingest: false, carry: false } as const;

function Dispatch({ hostRef, svgRef, input }: {
  hostRef: RefObject<HTMLDivElement | null>;
  svgRef: RefObject<SVGSVGElement | null>;
  input: { readonly current: SplineEditorInput };
}) {
  const registry = useActionsRegistry();
  const [move, insert, remove, weigh] = useMemo(() => splineEditorActions(input), [input]);
  useAction(move!);
  useAction(insert!);
  useAction(remove!);
  useAction(weigh!);
  useGestureDispatcher({
    canvasRef: hostRef,
    actions: registry!,
    entriesById: NO_TOOLS,
    keyboard: false,
    hears: 'own',
    channels: CHANNELS,
    clientToWorld: (x, y) => toViewBox(svgRef.current, x, y),
  });
  return null;
}

/** Mounts the editor's own dispatcher, its actions in a registry of their own. Renders nothing. */
function SplineEditorInputs(props: Parameters<typeof Dispatch>[0]) {
  return (
    <DepRegistryProvider>
      <ActiveToolContextProvider>
        <ActionsProvider>
          <Dispatch {...props} />
        </ActionsProvider>
      </ActiveToolContextProvider>
    </DepRegistryProvider>
  );
}

function Grid({ mode }: { mode: SplineMode }) {
  const end = maxAngle(mode);
  const endX = RAY_LENGTH * Math.cos(end);
  const endY = -RAY_LENGTH * Math.sin(end);
  return (
    <>
      {RINGS.map((r) => (
        <path
          key={r}
          d={`M ${r} 0 A ${r} ${r} 0 0 0 ${trimNumber(r * Math.cos(end), 2)} ${trimNumber(-r * Math.sin(end), 2)}`}
          fill="none"
          className={s.ring}
          strokeWidth="0.3"
        />
      ))}
      <line x1="0" y1="0" x2={RAY_LENGTH} y2="0" className={s.ray} strokeWidth="0.4" strokeDasharray="1.5 1.5" />
      <line x1="0" y1="0" x2={trimNumber(endX, 2)} y2={trimNumber(endY, 2)} className={s.ray} strokeWidth="0.4" strokeDasharray="1.5 1.5" />
      <text x={RAY_LENGTH} y="4" fontSize="3" textAnchor="end" className={s.rayLabel}>cardinal (s = 0)</text>
      <text x={trimNumber(endX + 2, 2)} y={trimNumber(endY - 1, 2)} fontSize="3" className={s.rayLabel}>
        {mode === 'octant' ? 'diagonal (s = 1)' : 'next cardinal (s = 1)'}
      </text>
    </>
  );
}

/**
 * An anchor's dot, spoke and readout, which Tab reaches and keys edit unless the editor is disabled. One whose weight
 * bends nothing is drawn at weight one and reads no weight.
 */
function AnchorDot({ anchor, name, mode, pinned, weighs, active, onKeyDown }: {
  anchor: SplineAnchor;
  /** What the anchor is called among the rest: "Anchor 2 of 5". */
  name: string;
  mode: SplineMode;
  pinned: boolean;
  weighs: boolean;
  active: boolean;
  /** Absent, the dot takes no focus. */
  onKeyDown?: (e: KeyboardEvent<SVGGElement>) => void;
}) {
  const at = polarPoint(mode, anchor.s, anchor.r);
  const text = `(${anchor.s.toFixed(2)}, ${anchor.r.toFixed(1)})${weighs ? ` w${anchor.w.toFixed(1)}` : ''}`;
  const label = anchorLabelAt(mode, at, text);
  const spoken = `${name}: ${anchor.s.toFixed(2)} along the curve, radius ${anchor.r.toFixed(1)}`
    + `${weighs ? `, weight ${anchor.w.toFixed(1)}` : ''}`;
  return (
    // biome-ignore lint/a11y/useSemanticElements: SVG has no <fieldset>; a named group is the dot's role.
    // biome-ignore lint/a11y/noInteractiveElementToNoninteractiveRole: the group takes keys for the anchor it names.
    <g className={s.anchor} role="group" aria-label={spoken} tabIndex={onKeyDown ? 0 : undefined} onKeyDown={onKeyDown}>
      <line x1="0" y1="0" x2={trimNumber(at.x, 2)} y2={trimNumber(at.y, 2)} className={s.spoke} strokeWidth="0.25" />
      <circle
        className={s.dot}
        data-pinned={pinned || undefined}
        data-active={active || undefined}
        cx={at.x}
        cy={at.y}
        r={dotRadius(weighs ? anchor.w : 1, active)}
        strokeWidth={DOT_STROKE}
      />
      <text x={label.x} y={label.y} textAnchor={label.anchor} fontSize={ANCHOR_LABEL_SIZE} className={s.anchorLabel}>
        {text}
      </text>
    </g>
  );
}

/**
 * Moves focus to the anchor dot a key inserted once it arrives: call the returned function with the index the new anchor
 * will take before inserting it. The next change of `anchors` focuses that dot, or nothing when the insert was refused.
 */
function useFocusOnArrival(svgRef: RefObject<SVGSVGElement | null>, anchors: readonly SplineAnchor[]) {
  const awaited = useRef<{ idx: number; count: number } | null>(null);
  useEffect(() => {
    const want = awaited.current;
    awaited.current = null;
    if (!want || anchors.length !== want.count) return;
    svgRef.current?.querySelectorAll<SVGGElement>('g[role="group"]')[want.idx]?.focus();
  }, [svgRef, anchors]);
  return (idx: number) => {
    awaited.current = { idx, count: anchors.length + 1 };
  };
}

/** One octant (or quadrant) of a spline base, drawn in polar form with its anchors as dots its actions edit. */
export function OctantSplineEditor({
  anchors, mode, evalAtS, disabled = false, weighsEnds = true, onAnchorDraft, onAnchorChange, onAnchorDelete, onAnchorAdd,
}: {
  anchors: SplineAnchor[];
  mode: SplineMode;
  /** Shows the curve without taking any edit to it. */
  disabled?: boolean;
  /** Whether the curve bends by its end anchors' weights, so the ends' weights are shown and edited. */
  weighsEnds?: boolean;
  evalAtS: (s: number) => number;
  /** An anchor as a drag passes through it. */
  onAnchorDraft: (idx: number, next: SplineAnchor) => void;
  /** An anchor settled: a drag's end, or a weight change. */
  onAnchorChange: (idx: number, next: SplineAnchor) => void;
  onAnchorDelete: (idx: number) => void;
  onAnchorAdd: (s: number, r: number) => void;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [active, setActive] = useState<number | null>(null);
  const samples = sampleCurve(mode, evalAtS);
  const input = useLatest<SplineEditorInput>({
    mode, anchors, samples, disabled, weighsEnds, setActive,
    draft: onAnchorDraft, commit: onAnchorChange, remove: onAnchorDelete, insert: onAnchorAdd,
  });
  useAnchorTouchClaim(hostRef, svgRef, input);
  const last = anchors.length - 1;
  const box = viewBoxOf(mode);
  const focusOnArrival = useFocusOnArrival(svgRef, anchors);
  const keyed = (idx: number) => (e: KeyboardEvent<SVGGElement>) => {
    const now = input.current;
    const edit = now.disabled ? undefined : anchorKeyEdit(now, idx, e.key, e.shiftKey, e.repeat);
    if (!edit) return;
    e.preventDefault();
    if (edit.kind === 'commit') now.commit(idx, edit.anchor);
    else if (edit.kind === 'remove') now.remove(idx);
    else if (edit.kind === 'insert') {
      focusOnArrival(idx < last ? idx + 1 : idx);
      now.insert(edit.s, heldR(evalAtS(edit.s)));
    }
  };
  return (
    <div className={s.editor} data-disabled={disabled || undefined}>
      <SplineEditorInputs hostRef={hostRef} svgRef={svgRef} input={input} />
      <div ref={hostRef}>
        <svg
          ref={svgRef}
          viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
          className={s.canvas}
          data-dragging={active !== null || undefined}
        >
          <Grid mode={mode} />
          <polyline
            points={samples.map((p) => `${trimNumber(p.x, 2)},${trimNumber(p.y, 2)}`).join(' ')}
            className={s.curve}
            strokeWidth="0.7"
            vectorEffect="non-scaling-stroke"
          />
          {anchors.map((anchor, idx) => (
            <AnchorDot
              key={idx}
              anchor={anchor}
              name={`Anchor ${idx + 1} of ${anchors.length}`}
              mode={mode}
              pinned={idx === 0 || idx === last}
              weighs={weighable({ anchors, weighsEnds }, idx)}
              active={active === idx}
              onKeyDown={disabled ? undefined : keyed(idx)}
            />
          ))}
        </svg>
      </div>
      <SplineHelp mode={mode} weighsEnds={weighsEnds} />
    </div>
  );
}

function SplineHelp({ mode, weighsEnds }: { mode: SplineMode; weighsEnds: boolean }) {
  return (
    <p className={s.help}>
      <strong>Drag</strong> a dot to move it. <strong>Shift-drag</strong> holds it to the straight line normal to the
      curve through it, so it moves directly toward or away from the curve. <strong>Scroll</strong> over{' '}
      {weighsEnds ? 'a dot' : 'an interior dot'} to change its weight, which its size follows.{' '}
      <strong>Right-click</strong> an interior dot to delete it. <strong>Alt-click</strong> to insert an anchor. From
      the keyboard, <strong>Tab</strong> to a dot: <strong>Left</strong> and <strong>Right</strong> move it along the
      curve, <strong>Up</strong> and <strong>Down</strong> move it out and in, <strong>+</strong> and{' '}
      <strong>−</strong> (or <strong>Page Up</strong> and <strong>Page Down</strong>) change its weight, and{' '}
      <strong>Delete</strong> removes it, and <strong>Insert</strong> (or <strong>I</strong>) adds one midway to the next;{' '}
      <strong>Shift</strong> takes a larger step. The end anchors (cream) stay on
      the cardinal and {mode === 'octant' ? 'diagonal axes' : 'next cardinal axis'}.
    </p>
  );
}
