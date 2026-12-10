import {
  type Action,
  ANY_MODS,
  type Carry,
  type InvocationCtx,
  screenToWorld,
  startCarry,
  useAction,
  useLatest,
  useVisibleRaf,
  viewToTransform,
} from '@weasel-js/core';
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
import { CameraContext } from '../canvas/CameraInput';
import { frameLocalToWorld } from '../canvas/cameraView';
import { layoutSize } from '../canvas/hostBox';
import type { WorldFrame } from '../canvas/worldSpec';
import type { DragDropCapability, DragFeedback, PaletteItem, Point } from '../instrument/types';
import { DragGhost } from './DragGhost';

/** The carry type a palette item travels as. */
export const PALETTE_CARRY_TYPE = 'labkit/palette-item';

/** The action a palette drop routes through, on the canvas it lands on. */
export const PALETTE_DROP_ID = 'labkit.paletteDrop';

/** A palette drag in progress. `screenPos` is in client pixels; `feedback` is
 *  the last `onDragOver` answer — `null` off the canvas or without one; `from`
 *  is the element the drag began on. */
export interface DragState {
  item: PaletteItem;
  from: Element;
  screenPos: Point;
  feedback: DragFeedback | null;
}

/** Inputs to `useDragDrop`: the capability, and the trial state a drop rewrites. */
export interface UseDragDropArgs<TS, TC> {
  capability: DragDropCapability<TS, TC>;
  state: TS;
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

/** What the drop action calls back into the hook with, in the instrument's world. */
interface DropSink {
  /** The item a carry's `value` stands for when it is this hook's own live drag, else `null`: a canvas takes only its
   *  own palette's drags. */
  carried(value: unknown): PaletteItem | null;
  over(world: Point | null): void;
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
  config,
  setState,
  emit,
}: UseDragDropArgs<TS, TC>): UseDragDropResult {
  const [drag, setDrag] = useState<DragState | null>(null);
  // Owned by the handlers below, which write it alongside every `setDrag`.
  const dragRef = useRef<DragState | null>(null);
  /** Where the carry is over the canvas, for the next frame's probe. */
  const pendingWorld = useRef<Point | null>(null);
  const carryRef = useRef<Carry | null>(null);
  /** What the live carry holds as its value: a copy of the item, so two drags of one item are never taken for each
   *  other. */
  const carriedRef = useRef<PaletteItem | null>(null);
  const liveRef = useLatest({ capability, state, config, setState, emit });
  /** The world point at the center of the view, set by the mounted `target`. */
  const centerRef = useRef<(() => Point | null) | null>(null);

  /** The state this hook's last drop produced, and the state it was made from: what a drop made since the last render
   *  checks against, since `state` has not caught up with it yet. */
  const droppedRef = useRef<{ from: TS; to: TS } | null>(null);

  const update = useCallback((next: DragState | null) => {
    dragRef.current = next;
    setDrag(next);
  }, []);

  const frameLoop = useVisibleRaf(() => {
    const world = pendingWorld.current;
    const active = dragRef.current;
    if (!active || !world) return;
    const live = liveRef.current;
    const feedback =
      live.capability.onDragOver?.(world, active.item, live.state, live.config) ?? null;
    update({ ...active, feedback });
  });

  const sink = useMemo<DropSink>(
    () => ({
      carried: (value) =>
        value != null && value === carriedRef.current ? (dragRef.current?.item ?? null) : null,
      over: (world) => {
        pendingWorld.current = world;
        if (world) {
          frameLoop.request();
          return;
        }
        frameLoop.cancel();
        const active = dragRef.current;
        if (active?.feedback) update({ ...active, feedback: null });
      },
      drop: (world, item) => {
        const live = liveRef.current;
        const { capability, config } = live;
        const refuses = (state: TS) =>
          capability.onDragOver?.(world, item, state, config)?.ok === false;
        const dropped = droppedRef.current;
        // Asked again where it lands: the last frame's answer may be for another spot.
        if (refuses(dropped?.from === live.state ? dropped.to : live.state)) return;
        live.emit('canvas.itemAdded');
        live.setState((prev) => {
          if (refuses(prev)) return prev;
          const to = capability.onDrop(world, item, prev, config);
          droppedRef.current = { from: live.state, to };
          return to;
        });
      },
    }),
    [frameLoop, liveRef, update],
  );

  const clearDrag = useCallback(() => {
    pendingWorld.current = null;
    frameLoop.cancel();
    carryRef.current = null;
    carriedRef.current = null;
    update(null);
  }, [frameLoop, update]);

  const startDrag = useCallback(
    (item: PaletteItem, e: ReactPointerEvent) => {
      // Only a primary-button press drags, as the dispatcher's own drags do.
      if (carryRef.current || e.button !== 0) return;
      update({
        item,
        from: e.currentTarget,
        screenPos: { x: e.clientX, y: e.clientY },
        feedback: null,
      });
      const value = { ...item };
      carriedRef.current = value;
      carryRef.current = startCarry(
        e.currentTarget,
        e,
        { type: PALETTE_CARRY_TYPE, value },
        {
          onMove: (ev) => {
            const current = dragRef.current;
            if (current) update({ ...current, screenPos: { x: ev.clientX, y: ev.clientY } });
          },
          onEnd: clearDrag,
          // An interrupted gesture never named a destination, so it drops nothing.
          onCancel: clearDrag,
        },
      );
    },
    [clearDrag, update],
  );

  const place = useCallback(
    (item: PaletteItem) => {
      if (carryRef.current) return;
      const world = centerRef.current?.();
      if (world) sink.drop(world, item);
    },
    [sink],
  );

  // Feedback answers for the state and config it was asked under: a change to either asks again where the carry is.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a probe reads them through liveRef; they are its triggers.
  useEffect(() => {
    if (dragRef.current && pendingWorld.current) frameLoop.request();
  }, [capability, state, config, frameLoop]);

  useEffect(() => () => carryRef.current?.cancel(), []);

  const target = useMemo(() => <PaletteDropTarget sink={sink} centerRef={centerRef} />, [sink]);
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
        sink.over(world(ctx));
        return {
          onMove: (c) => sink.over(world(c)),
          onEnd: (c, reason) => {
            sink.over(null);
            if (reason === 'commit') sink.drop(world(c), item);
          },
        };
      },
    },
  };
}

/** Binds the palette drop on the canvas around it, and answers `centerRef` with the world point at its view's
 *  center while mounted. Renders nothing. */
function PaletteDropTarget({
  sink,
  centerRef,
}: {
  sink: DropSink;
  centerRef: { current: (() => Point | null) | null };
}) {
  const camera = useContext(CameraContext);
  const cameraRef = useLatest(camera);
  const frameRef = useLatest(camera?.frame);
  const action = useMemo(() => paletteDropAction(sink, () => frameRef.current), [sink, frameRef]);
  useAction(action);
  useEffect(() => {
    const at = (): Point | null => {
      const cam = cameraRef.current;
      // A collapsed canvas (`display: none`) has no view to find the center of.
      const size = cam && layoutSize(cam.element());
      if (!cam || !size) return null;
      const [x, y] = screenToWorld(
        size.width / 2,
        size.height / 2,
        viewToTransform(cam.view.get()),
      );
      return frameLocalToWorld({ x, y }, cam.frame);
    };
    centerRef.current = at;
    return () => {
      if (centerRef.current === at) centerRef.current = null;
    };
  }, [centerRef, cameraRef]);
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
