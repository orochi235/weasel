import { useRef, useState, type CSSProperties } from 'react';
import {
  dragPointOf, useDragGesture, useDragHandle, useDragRadial, useDragRect, useDropZone, useKeyModifiers,
  type DragGestureController, type DragRadialController, type DragRectController,
} from '@weasel-js/core';
import { RAD_TO_DEG } from '@weasel-js/geom';
import { openPointerSession, startThresholdDrag, type ModifierState } from '@weasel-js/routing';
import { useHandleDrag, type HandleDragPoint } from '@weasel-js/routing/react';
import num from '@weasel-js/theme/numeric.module.css';
import { SegmentedBar, type SegmentedBarItem } from '@weasel-js/ui/components/Segmented';
import { CLICK_TH, drawGestures, H, HANDLE_RECT, NO_OVERLAYS, TH, W, type ModeId, type Overlays } from './GesturesDemo.draw';
import { fixedText as fmt } from './fixedText';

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
  drag: 'useDragGesture: drag to trace the pointer in world and client coordinates.',
  rect: 'useDragRect: drag in any direction; the bounds never come out negative.',
  radial: 'useDragRadial: drag out from the press point to read an angle and a radius.',
  threshold: `startThresholdDrag: no move is reported until the pointer leaves the ${TH}px circle.`,
  click: `useDragGesture with thresholdReached: let go inside ${CLICK_TH}px for a click, past it for a drag.`,
  handle: 'useHandleDrag: drag inside the rectangle, whose top-left corner is the origin.',
  drop: 'useDragHandle and useDropZone: drag the chip over both zones; only one accepts it.',
};

const modsOf = (e: PointerEvent | React.PointerEvent): ModifierState =>
  ({ alt: e.altKey, shift: e.shiftKey, meta: e.metaKey, ctrl: e.ctrlKey });

type PointFed = Pick<DragGestureController, 'start' | 'move' | 'end' | 'cancel'>;

/** `useDragRect` and `useDragRadial` take a world point where `useDragGesture` takes the whole drag point. */
const pointFed = (c: DragRectController | DragRadialController): PointFed => ({
  start: (p, mods) => c.start(p.worldX, p.worldY, mods),
  move: (p, mods) => c.move(p.worldX, p.worldY, mods),
  end: c.end,
  cancel: c.cancel,
});

export function GesturesDemo() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mode, setMode] = useState<ModeId>('drag');
  const [readout, setReadout] = useState(HINTS.drag);
  const mods = useKeyModifiers();
  // The drag or press in flight on the canvas, if any.
  const live = useRef<{ cancel: () => void } | null>(null);

  const ov = useRef<Overlays>({ ...NO_OVERLAYS });
  const draw = (of = mode) => {
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) drawGestures(ctx, of, ov.current);
  };

  // A canceled gesture (pointercancel, Escape, a blur) leaves nothing drawn.
  const canceled = (key: keyof Overlays, what: string) => {
    ov.current[key] = null;
    setReadout(`${what} canceled: the gesture ended without a release`);
    draw();
  };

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
      setReadout(`angle ${fmt(c.rotation * RAD_TO_DEG)}° · radius ${fmt(c.radius)}px · center (${fmt(c.center.x)}, ${fmt(c.center.y)})`);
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
      setReadout(`result ${result} · wasSubThreshold ${c.wasSubThreshold}`);
      draw();
    },
    onCancel: () => canceled('click', 'press'),
  });

  const showLocal = (p: HandleDragPoint) => {
    ov.current.handle = p;
    setReadout(`local (${fmt(p.x)}, ${fmt(p.y)}) in a ${HW}×${HH} rectangle`);
    draw();
  };
  const handle = useHandleDrag<HTMLDivElement>({ onStart: showLocal, onMove: showLocal });

  const [overA, setOverA] = useState(false);
  const [overB, setOverB] = useState(false);
  const chip = useDragHandle(() => ({ kind: 'shape', ids: ['rect-a', 'rect-b'] }));
  const zoneA = useDropZone<HTMLDivElement>({
    accepts: (kind) => kind === 'shape',
    onOver: setOverA,
    onDrop: (p) => setReadout(`Zone A got kind ${p.kind} · ids ${p.ids.join(', ')}`),
  });
  const zoneB = useDropZone<HTMLDivElement>({
    accepts: (kind) => kind === 'image',
    onOver: setOverB,
    onDrop: (p) => setReadout(`Zone B got kind ${p.kind}`),
  });

  const controllers: Partial<Record<ModeId, PointFed>> = { drag, click, rect: pointFed(rect), radial: pointFed(radial) };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    // A second button or finger mid-drag is not a new drag.
    if (e.button !== 0 || live.current) return;
    const canvas = e.currentTarget;
    const p = dragPointOf(e, canvas);
    if (!p) return;

    if (mode === 'threshold') {
      const pressed = { x: p.worldX, y: p.worldY };
      ov.current.threshold = { ...pressed, cur: pressed, engaged: false };
      setReadout(`threshold ${TH}px · engaged ✗`);
      draw();
      live.current = startThresholdDrag(e, {
        threshold: TH,
        onStart: () => { if (ov.current.threshold) ov.current.threshold.engaged = true; },
        onMove: (ev) => {
          const at = dragPointOf(ev, canvas);
          if (at && ov.current.threshold) ov.current.threshold.cur = { x: at.worldX, y: at.worldY };
          setReadout(`threshold ${TH}px · engaged ✓ · moved ${fmt(Math.hypot(ev.clientX - p.clientX, ev.clientY - p.clientY))}px`);
          draw();
        },
        onEnd: () => { live.current = null; },
        onCancel: () => { live.current = null; canceled('threshold', 'threshold drag'); },
        onClick: () => {
          live.current = null;
          setReadout('let go inside the circle: a click, not a drag');
        },
      });
      return;
    }

    const controller = controllers[mode];
    if (!controller) return;
    controller.start(p, modsOf(e));
    // The session ends the gesture on release, and cancels it on pointercancel, Escape, a blur, a missed release, or a
    // new press of its pointer.
    live.current = openPointerSession(canvas, e, {
      onMove: (ev) => {
        const at = dragPointOf(ev, canvas);
        if (at) controller.move(at, modsOf(ev));
      },
      onEnd: () => { live.current = null; controller.end(); },
      onCancel: () => { live.current = null; controller.cancel(); },
    }, { missedRelease: 'cancel' });
  };

  const selectMode = (id: ModeId) => {
    live.current?.cancel();
    ov.current = { ...NO_OVERLAYS };
    setMode(id);
    setReadout(HINTS[id]);
    draw(id);
  };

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
          // Lies over the drawn rectangle: useHandleDrag reports coordinates local to this element.
          <div className="ckd-gestures-hit" style={HIT_BOX} {...handle} />
        )}
        {mode === 'drop' && (
          <div className="ckd-gestures-dnd">
            <div className="ckd-gestures-chip" {...chip}>
              kind: shape
            </div>
            <div ref={zoneA} className={`ckd-gestures-zone${overA ? ' is-over' : ''}`}>
              Zone A accepts shape
            </div>
            <div ref={zoneB} className={`ckd-gestures-zone${overB ? ' is-over' : ''}`}>
              Zone B accepts image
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
