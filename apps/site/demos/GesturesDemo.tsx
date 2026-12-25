import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { openPointerSession, startThresholdDrag, type PointerSession, type ThresholdDragHandle } from '@weasel-js/routing';
import { useHandleDrag } from '@weasel-js/routing/react';
import {
  clientToCanvas,
  dragPointOf,
  useDragGesture,
  useDragRect,
  useDragRadial,
  useDragHandle,
  useDropZone,
  useKeyModifiers,
} from '@weasel-js/core';
import { useLatest, type ModifierState } from '@weasel-js/core';
import num from '@weasel-js/theme/numeric.module.css';
import { SegmentedBar, type SegmentedBarItem } from '@weasel-js/ui/components/Segmented';
import { RAD_TO_DEG } from '@weasel-js/geom';
import { CLICK_TH, drawGestures, H, HANDLE_RECT, NO_OVERLAYS, TH, W, type ModeId, type Overlays } from './GesturesDemo.draw';
import { fixedText } from './fixedText';

/**
 * The drag primitives under the dispatcher, driven by this demo's own pointer
 * handlers on purpose: an app binds gestures to actions instead.
 */

const { width: HW, height: HH } = HANDLE_RECT;
const HIT_BOX = {
  '--hit-x': `${HANDLE_RECT.x}px`, '--hit-y': `${HANDLE_RECT.y}px`,
  '--hit-width': `${HW}px`, '--hit-height': `${HH}px`,
} as CSSProperties;

const MODE_ITEMS: SegmentedBarItem<ModeId>[] = [
  { value: 'drag', label: 'drag' },
  { value: 'rect', label: 'drag-rect' },
  { value: 'radial', label: 'radial' },
  { value: 'threshold', label: 'threshold' },
  { value: 'click', label: 'click vs drag' },
  { value: 'handle', label: 'local-space' },
  { value: 'drop', label: 'drag + drop' },
];

const HINTS: Record<ModeId, string> = {
  drag: 'useDragGesture — press & drag to trace the pointer; reads world + client coords and phase.',
  rect: 'useDragRect — drag a marquee; the hook reports normalized bounds {x, y, width, height}.',
  radial: 'useDragRadial — drag out from the press point; the hook reports angle + radius, not x/y.',
  threshold: `startThresholdDrag — no move events fire until you cross the ${TH}px dead-zone (then it engages).`,
  click: `useDragGesture w/ thresholdReached — release inside ${CLICK_TH}px = click, past it = drag.`,
  handle: 'useHandleDrag — drag inside the rect; coords are local to that element, not the surface.',
  drop: 'useDragHandle + useDropZone — drag the chip; only the zone whose accepts() matches lights up.',
};

const fmt = (n: number) => fixedText(n);

export function GesturesDemo() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mode, setMode] = useState<ModeId>('drag');
  const modeRef = useRef<ModeId>('drag');
  const [readout, setReadout] = useState(HINTS.drag);
  const mods = useKeyModifiers();

  // Overlay state lives in a ref so draw() reads it without depending on the
  // controller instances (which change identity each render).
  const ov = useRef<Overlays>({ ...NO_OVERLAYS });

  const draw = useCallback(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) drawGestures(ctx, modeRef.current, ov.current);
  }, []);

  // ── coordinate helpers ─────────────────────────────────────────────────────
  const modsOf = (e: PointerEvent | React.PointerEvent): ModifierState => ({
    alt: e.altKey, shift: e.shiftKey, meta: e.metaKey, ctrl: e.ctrlKey,
  });

  const thresholdDrag = useRef<ThresholdDragHandle | null>(null);

  // A canceled gesture (pointercancel, Escape, a blur) leaves nothing drawn.
  const canceled = (key: keyof Overlays, what: string) => {
    ov.current[key] = null;
    setReadout(`${what} canceled — the gesture ended without a release`);
    draw();
  };

  // ── controllers (drag / rect / radial / click) ─────────────────────────────
  const drag = useDragGesture({
    onStart: (c) => {
      ov.current.drag = { trace: [{ x: c.start.worldX, y: c.start.worldY }], start: { x: c.start.worldX, y: c.start.worldY } };
      draw();
    },
    onMove: (c) => {
      ov.current.drag?.trace.push({ x: c.current.worldX, y: c.current.worldY });
      setReadout(
        `phase ${c.phase} · world (${fmt(c.current.worldX)}, ${fmt(c.current.worldY)}) · ` +
        `client (${fmt(c.current.clientX)}, ${fmt(c.current.clientY)}) · ` +
        `Δ (${fmt(c.current.worldX - c.start.worldX)}, ${fmt(c.current.worldY - c.start.worldY)})`,
      );
      draw();
    },
    onCancel: () => canceled('drag', 'drag'),
  });

  const rect = useDragRect({
    onMove: (c) => {
      ov.current.rect = c.bounds;
      setReadout(`bounds x ${fmt(c.bounds.x)} · y ${fmt(c.bounds.y)} · w ${fmt(c.bounds.width)} · h ${fmt(c.bounds.height)}`);
      draw();
    },
    onEnd: () => { ov.current.rect = null; draw(); },
    onCancel: () => canceled('rect', 'marquee'),
  });

  const radial = useDragRadial({
    onMove: (c) => {
      ov.current.radial = { cx: c.center.x, cy: c.center.y, radius: c.radius, rotation: c.rotation };
      const deg = fmt(c.rotation * RAD_TO_DEG);
      setReadout(`angle ${deg}° · radius ${fmt(c.radius)}px · center (${fmt(c.center.x)}, ${fmt(c.center.y)})`);
      draw();
    },
    onEnd: () => { ov.current.radial = null; draw(); },
    onCancel: () => canceled('radial', 'radial drag'),
  });

  const click = useDragGesture({
    thresholdReached: (c) =>
      Math.hypot(c.current.worldX - c.start.worldX, c.current.worldY - c.start.worldY) > CLICK_TH,
    onStart: (c) => {
      ov.current.click = { sx: c.start.worldX, sy: c.start.worldY, cx: c.current.worldX, cy: c.current.worldY, active: false, result: null };
      setReadout(`phase pending · move past ${CLICK_TH}px to become a drag`);
      draw();
    },
    onActivate: () => { if (ov.current.click) ov.current.click.active = true; },
    onMove: (c) => {
      if (ov.current.click) {
        ov.current.click.cx = c.current.worldX;
        ov.current.click.cy = c.current.worldY;
        ov.current.click.active = c.phase === 'active';
      }
      setReadout(`phase ${c.phase} · moved ${fmt(Math.hypot(c.current.worldX - c.start.worldX, c.current.worldY - c.start.worldY))}px`);
      draw();
    },
    onEnd: (c) => {
      const result = c.wasSubThreshold ? 'CLICK' : 'DRAG';
      if (ov.current.click) ov.current.click.result = result;
      setReadout(`result: ${result} — sub-threshold release ${c.wasSubThreshold ? '✓' : '✗'} (threshold ${CLICK_TH}px)`);
      draw();
    },
    onCancel: () => canceled('click', 'press'),
  });

  // ── local-space handle (useHandleDrag) ──────────────────────────────────────
  const handle = useHandleDrag<HTMLDivElement>({
    onStart: (p) => { ov.current.handle = p; draw(); },
    onMove: (p) => {
      ov.current.handle = p;
      setReadout(`local (${fmt(p.x)}, ${fmt(p.y)}) inside the ${HW}×${HH} rect — origin is the rect's top-left`);
      draw();
    },
  });

  // ── drag-and-drop (useDragHandle + useDropZone) ─────────────────────────────
  const [overA, setOverA] = useState(false);
  const [overB, setOverB] = useState(false);
  const chip = useDragHandle(() => ({ kind: 'shape', ids: ['rect-a', 'rect-b'] }));
  const zoneA = useDropZone<HTMLDivElement>({
    accepts: (k) => k === 'shape',
    onOver: setOverA,
    onDrop: (p) => setReadout(`dropped kind "${p.kind}" ids [${p.ids.join(', ')}] → Zone A`),
  });
  const zoneB = useDropZone<HTMLDivElement>({
    accepts: (k) => k === 'image',
    onOver: setOverB,
    onDrop: (p) => setReadout(`dropped "${p.kind}" → Zone B`),
  });

  // ── pointer routing on the canvas ───────────────────────────────────────────
  // What the mode in flight does with its pointer. Read through a ref: the controllers change identity each render.
  const gesture = useLatest({
    move: (e: PointerEvent, canvas: HTMLCanvasElement) => {
      const m = modeRef.current;
      const p = dragPointOf(e, canvas);
      if (!p) return;
      if (m === 'drag') drag.move(p, modsOf(e));
      else if (m === 'click') click.move(p, modsOf(e));
      else if (m === 'rect') rect.move(p.worldX, p.worldY, modsOf(e));
      else if (m === 'radial') radial.move(p.worldX, p.worldY, modsOf(e));
    },
    end: () => {
      const m = modeRef.current;
      if (m === 'drag') drag.end();
      else if (m === 'click') click.end();
      else if (m === 'rect') rect.end();
      else if (m === 'radial') radial.end();
    },
    cancel: () => {
      const m = modeRef.current;
      if (m === 'drag') drag.cancel();
      else if (m === 'click') click.cancel();
      else if (m === 'rect') rect.cancel();
      else if (m === 'radial') radial.cancel();
    },
  });
  // The session ends the gesture on release, and cancels it on pointercancel, Escape, a blur, a missed release, or a
  // new press of its pointer. A second button or finger mid-drag is not a new drag.
  const session = useRef<PointerSession | null>(null);
  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 || session.current?.active || thresholdDrag.current) return;
    const m = modeRef.current;
    const canvas = e.currentTarget;
    const p = dragPointOf(e, canvas);
    if (!p) return;
    if (m === 'drag') drag.start(p, modsOf(e));
    else if (m === 'click') click.start(p, modsOf(e));
    else if (m === 'rect') rect.start(p.worldX, p.worldY, modsOf(e));
    else if (m === 'radial') radial.start(p.worldX, p.worldY, modsOf(e));
    if (m === 'drag' || m === 'click' || m === 'rect' || m === 'radial') {
      session.current = openPointerSession(canvas, e, {
        onMove: (ev) => gesture.current.move(ev, canvas),
        onEnd: () => gesture.current.end(),
        onCancel: () => gesture.current.cancel(),
      }, { missedRelease: 'cancel' });
    } else if (m === 'threshold') {
      const local = (cx: number, cy: number) => {
        const at = clientToCanvas(canvas, cx, cy);
        return at && { x: at[0], y: at[1] };
      };
      const pressed = { x: p.worldX, y: p.worldY };
      ov.current.threshold = { ...pressed, cur: pressed, engaged: false };
      setReadout(`threshold ${TH}px · engaged ✗ — no move events until you cross the dead-zone`);
      draw();
      const sx = e.clientX, sy = e.clientY;
      const done = () => { thresholdDrag.current = null; };
      thresholdDrag.current = startThresholdDrag(e, {
        threshold: TH,
        onStart: () => { if (ov.current.threshold) ov.current.threshold.engaged = true; },
        onMove: (ev) => {
          const at = local(ev.clientX, ev.clientY);
          if (at && ov.current.threshold) ov.current.threshold.cur = at;
          setReadout(`threshold ${TH}px · engaged ✓ · moved ${fmt(Math.hypot(ev.clientX - sx, ev.clientY - sy))}px`);
          draw();
        },
        onEnd: done,
        onCancel: () => { done(); canceled('threshold', 'threshold drag'); },
        onClick: () => {
          done();
          setReadout(`threshold ${TH}px · released inside the dead-zone — that was a click, not a drag`);
        },
      });
    }
  };

  const selectMode = (id: ModeId) => {
    session.current?.cancel();
    session.current = null;
    for (const g of [drag, click, rect, radial, thresholdDrag.current]) g?.cancel();
    thresholdDrag.current = null;
    modeRef.current = id;
    setMode(id);
    ov.current = { ...NO_OVERLAYS };
    setReadout(HINTS[id]);
    draw();
  };

  useEffect(() => { draw(); }, [draw]);

  return (
    <div className="ckd-gestures">
      <SegmentedBar
        items={MODE_ITEMS}
        value={mode}
        onChange={(id) => id && selectMode(id)}
        aria-label="Gesture"
        size="sm"
      />

      <div className="ckd-gestures-surface">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="ckd-canvas"
          onPointerDown={onPointerDown}
        />
        {mode === 'handle' && (
          // Transparent hit-target overlaying the drawn rect; useHandleDrag
          // reports coords local to *this* element.
          <div className="ckd-gestures-hit" style={HIT_BOX} {...handle} />
        )}
        {mode === 'drop' && (
          <div className="ckd-gestures-dnd">
            <div className="ckd-gestures-chip" {...chip}>
              chip · kind: shape · ids: [rect-a, rect-b]
            </div>
            <div ref={zoneA} className={`ckd-gestures-zone${overA ? ' is-over' : ''}`}>
              Zone A — accepts: shape ✓
            </div>
            <div ref={zoneB} className={`ckd-gestures-zone${overB ? ' is-over' : ''}`}>
              Zone B — accepts: image ✗
            </div>
          </div>
        )}
      </div>

      <div className={`ckd-gestures-readout ${num.numeric}`}>{readout}</div>

      <div className="ckd-gestures-mods" aria-label="Live modifier state">
        {(['shift', 'alt', 'meta', 'ctrl'] as const).map((k) => (
          <span key={k} className={`ckd-gestures-mod${mods[k] ? ' is-on' : ''}`}>{k}</span>
        ))}
      </div>
    </div>
  );
}
