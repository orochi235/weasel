import { screenToWorld, viewToTransform } from '@weasel-js/core';
import { startCarry, type Action, type Carry, type InvocationCtx } from '@weasel-js/routing';
import { ANY_MODS } from '@weasel-js/gestures';
import { useAction } from '@weasel-js/routing/react';
import { useLatest, useVisibleRaf } from '@weasel-js/react';
import {
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { CameraContext, type CameraContextValue } from '../canvas/CameraInput';
import { CanvasStackContext } from '../canvas/CanvasStackContext';
import { frameLocalToWorld } from '../canvas/cameraView';
import { clientToHost, hostBox, layoutSize } from '../canvas/hostBox';
import type { WorldFrame } from '../canvas/worldSpec';
import type { DragDropCapability, DragFeedback, PaletteItem, Point } from '../instrument/types';
import { DragGhost } from './DragGhost';

/** The carry type a palette item travels as. */
export const PALETTE_CARRY_TYPE = 'labkit/palette-item';

/** The action a palette drop routes through, on the canvas it lands on. */
export const PALETTE_DROP_ID = 'labkit.paletteDrop';

/** A palette drag in progress, brought up to date once per frame. `screenPos`
 *  is in client pixels; `feedback` is `onDragOver`'s answer for the item there
 *  — `null` off the canvas or without one; `from` is the element the drag
 *  began on. */
export interface DragState {
  item: PaletteItem;
  from: Element;
  screenPos: Point;
  feedback: DragFeedback | null;
}

/** Inputs to `useDragDrop`: the capability, and the trial state a drop rewrites. */
export interface UseDragDropArgs<TS, TC> {
  capability: DragDropCapability<TS, TC>;
  /** The state as last rendered. A change to it asks `onDragOver` again under a drag held still. */
  state: TS;
  /** The state with every write already made, including those not yet rendered: what `setState` would hand an
   *  updater now. `onDragOver` answers for it. */
  getState: () => TS;
  config: TC;
  setState: (next: TS | ((prev: TS) => TS)) => void;
  emit: (event: string) => void;
}

/** The live drag, the handler a palette item calls on pointerdown, and the
 *  drop target to render inside the canvas the palette drops onto. */
export interface UseDragDropResult {
  drag: DragState | null;
  startDrag: (item: PaletteItem, e: ReactPointerEvent) => void;
  /** Drops `item` at the center of the canvas view, as a release there would: the palette's keyboard path. Does
   *  nothing while a drag is live or before `target` is mounted. */
  place: (item: PaletteItem) => void;
  /** Render inside a `<CanvasStack>`: it binds the palette drop on that
   *  canvas's dispatcher, beside its pan, zoom, and tap. */
  target: ReactNode;
}

/** Where a live carry is: its pointer in client px, and whether that is over this hook's canvas. */
interface Hover {
  client: Point;
  over: boolean;
}

/** Points of the mounted canvas in the instrument's world, through its camera as it stands; `null` where it has
 *  none, as a collapsed canvas has. */
interface DropPoints {
  center(): Point | null;
  at(client: Point): Point | null;
}

/** What the drop target calls back into the hook with. */
interface DropSink {
  /** The item a carry's `value` stands for when it is this hook's own live drag, else `null`: a canvas takes only its
   *  own palette's drags. */
  carried(value: unknown): PaletteItem | null;
  /** The carry came over the canvas, or left it. */
  over(on: boolean): void;
  /** What a verdict answers for changed under a carry that may be held still. */
  refresh(): void;
  /** Drops `item` at a point in the instrument's world. */
  drop(world: Point, item: PaletteItem): void;
}

/**
 * Run palette-to-canvas drags for a `DragDropCapability`. A palette item's
 * primary-button press starts a carry; releasing it over the canvas `target`
 * is rendered in emits `'canvas.itemAdded'` and then applies `onDrop`'s state,
 * so an undo snapshot taken on the event holds the state from before it.
 * Releasing anywhere else, over another hook's canvas, where `onDragOver`
 * answers `ok: false`, or a canceled gesture, drops nothing. `onDragOver` is
 * probed at most once per frame while the carry is over the canvas, and once
 * more at the release.
 */
export function useDragDrop<TS, TC>({
  capability,
  state,
  getState,
  config,
  setState,
  emit,
}: UseDragDropArgs<TS, TC>): UseDragDropResult {
  const [drag, setDrag] = useState<DragState | null>(null);
  // Owned by the handlers below, which write it alongside every `setDrag`.
  const dragRef = useRef<DragState | null>(null);
  /** Written as the pointer moves, and read by the frame that publishes it. */
  const hoverRef = useRef<Hover | null>(null);
  const carryRef = useRef<Carry | null>(null);
  /** What the live carry holds as its value: a copy of the item, so two drags of one item are never taken for each
   *  other. */
  const carriedRef = useRef<PaletteItem | null>(null);
  const liveRef = useLatest({ capability, getState, config, setState, emit });
  /** Set by the mounted `target`. */
  const pointsRef = useRef<DropPoints | null>(null);

  const update = useCallback((next: DragState | null) => {
    dragRef.current = next;
    setDrag(next);
  }, []);

  // The position and its verdict go out together, so nothing draws one spot's verdict at another.
  const frameLoop = useVisibleRaf(() => {
    const hover = hoverRef.current;
    const active = dragRef.current;
    if (!active || !hover) return;
    const { capability, getState, config } = liveRef.current;
    const world = hover.over ? pointsRef.current?.at(hover.client) : null;
    const feedback = world
      ? (capability.onDragOver?.(world, active.item, getState(), config) ?? null)
      : null;
    update({ ...active, screenPos: hover.client, feedback });
  });

  const moveHover = useCallback(
    (to: Partial<Hover>) => {
      if (!hoverRef.current) return;
      hoverRef.current = { ...hoverRef.current, ...to };
      frameLoop.request();
    },
    [frameLoop],
  );

  const sink = useMemo<DropSink>(
    () => ({
      carried: (value) =>
        value != null && value === carriedRef.current ? (dragRef.current?.item ?? null) : null,
      over: (on) => moveHover({ over: on }),
      refresh: () => {
        if (hoverRef.current?.over) frameLoop.request();
      },
      drop: (world, item) => {
        const { capability, getState, config, setState, emit } = liveRef.current;
        // Asked again where it lands: the last frame's answer may be for another spot.
        if (capability.onDragOver?.(world, item, getState(), config)?.ok === false) return;
        emit('canvas.itemAdded');
        setState((prev) => capability.onDrop(world, item, prev, config));
      },
    }),
    [frameLoop, liveRef, moveHover],
  );

  const clearDrag = useCallback(() => {
    hoverRef.current = null;
    frameLoop.cancel();
    carryRef.current = null;
    carriedRef.current = null;
    update(null);
  }, [frameLoop, update]);

  const startDrag = useCallback(
    (item: PaletteItem, e: ReactPointerEvent) => {
      // Only a primary-button press drags, as the dispatcher's own drags do.
      if (carryRef.current || e.button !== 0) return;
      const client = { x: e.clientX, y: e.clientY };
      hoverRef.current = { client, over: false };
      update({ item, from: e.currentTarget, screenPos: client, feedback: null });
      const value = { ...item };
      carriedRef.current = value;
      carryRef.current = startCarry(
        e.currentTarget,
        e,
        { type: PALETTE_CARRY_TYPE, value },
        {
          onMove: (ev) => moveHover({ client: { x: ev.clientX, y: ev.clientY } }),
          onEnd: clearDrag,
          // An interrupted gesture never named a destination, so it drops nothing.
          onCancel: clearDrag,
        },
      );
    },
    [clearDrag, moveHover, update],
  );

  const place = useCallback(
    (item: PaletteItem) => {
      if (carryRef.current) return;
      const world = pointsRef.current?.center();
      if (world) sink.drop(world, item);
    },
    [sink],
  );

  // Feedback answers for the state and config it was asked under: a change to either asks again where the carry is.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a probe reads them through liveRef; they are its triggers.
  useEffect(() => sink.refresh(), [capability, state, config, sink]);

  useEffect(() => () => carryRef.current?.cancel(), []);

  const target = useMemo(() => <PaletteDropTarget sink={sink} pointsRef={pointsRef} />, [sink]);
  return { drag, startDrag, place, target };
}

function paletteDropAction(sink: DropSink, frame: () => WorldFrame | undefined): Action {
  const world = (ctx: InvocationCtx): Point => frameLocalToWorld(ctx.world, frame());
  return {
    id: PALETTE_DROP_ID,
    label: 'Drop a palette item',
    defaultBinding: [
      {
        spec: {
          kind: 'carry',
          types: [PALETTE_CARRY_TYPE],
          mods: ANY_MODS,
        },
        opts: { id: `${PALETTE_DROP_ID}.carry` },
      },
    ],
    invoker: {
      timing: 'ongoing',
      start: (ctx) => {
        const item = sink.carried(ctx.carry?.value);
        if (!item) return {};
        sink.over(true);
        return {
          onEnd: (c, reason) => {
            sink.over(false);
            if (reason === 'commit') sink.drop(world(c), item);
          },
        };
      },
    },
  };
}

/** `p`, in layout px from `cam`'s top-left, in the instrument's world. */
function hostToWorld(cam: CameraContextValue, p: Point): Point {
  const [x, y] = screenToWorld(p.x, p.y, viewToTransform(cam.view.get()));
  return frameLocalToWorld({ x, y }, cam.frame);
}

/** Binds the palette drop on the canvas around it, answers `pointsRef` with that canvas's points while mounted, and
 *  asks for a new verdict as its camera moves. Renders nothing. */
function PaletteDropTarget({
  sink,
  pointsRef,
}: {
  sink: DropSink;
  pointsRef: { current: DropPoints | null };
}) {
  const camera = useContext(CameraContext);
  const cameraRef = useLatest(camera);
  const frameRef = useLatest(camera?.frame);
  const action = useMemo(() => paletteDropAction(sink, () => frameRef.current), [sink, frameRef]);
  useAction(action);
  useEffect(() => {
    const points: DropPoints = {
      center: () => {
        const cam = cameraRef.current;
        const size = cam && layoutSize(cam.element());
        return size ? hostToWorld(cam, { x: size.width / 2, y: size.height / 2 }) : null;
      },
      // As the camera's dispatcher maps the pointer, so a hover's verdict is the release's.
      at: (client) => {
        const cam = cameraRef.current;
        const p = cam && clientToHost(hostBox(cam.element()), client.x, client.y);
        return p ? hostToWorld(cam, p) : null;
      },
    };
    pointsRef.current = points;
    return () => {
      if (pointsRef.current === points) pointsRef.current = null;
    };
  }, [pointsRef, cameraRef]);

  // A zoom or a pan puts another world point under a pointer held still.
  const stack = useContext(CanvasStackContext);
  const view = stack?.view;
  const frame = stack?.frame;
  // biome-ignore lint/correctness/useExhaustiveDependencies: the view and frame are the triggers; the probe reads the camera.
  useEffect(() => sink.refresh(), [view, frame, sink]);
  return null;
}

/** Props for `DragOverlay`. */
export interface DragOverlayProps {
  drag: DragState | null;
}

/** The ghost for `drag`, with `onDragOver`'s reason for refusing a drop there, or nothing when no drag is live. */
export function DragOverlay({ drag }: DragOverlayProps) {
  if (!drag) return null;
  const refused = drag.feedback?.ok === false ? drag.feedback.reason : undefined;
  return (
    <DragGhost item={drag.item} screenPos={drag.screenPos} from={drag.from} reason={refused} />
  );
}
