import {
  type ActionsRegistry,
  clientScaleOf,
  effectivePose,
  type NodeId,
  type RectPose,
  SceneCanvas,
  type SceneCanvasApi,
  useTransformFollower,
  type View,
  WeaselProvider,
} from '@weasel-js/core';
import { commitDeleteToScene, createDeleteAction } from '@weasel-js/editing';
import * as presets from '@weasel-js/editing/presets';
import { useLatest } from '@weasel-js/react';
import { useElementSize } from '@weasel-js/routing/react';
import {
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { createPortal } from 'react-dom';
import {
  useSurfaceCanvas,
  useSurfaceContainer,
  useSurfaceOptional,
} from '../../surface/useSurfaceTile';
import type { LensDescribeContext, LensSources } from '../sources/lensSource';
import { watchMoves } from '../watchMoves';
import { createSeamPreview, seamAction, seamLayer } from './compare';
import { LensInterior, type LensReadoutProps } from './LensInterior';
import { sceneToClient } from './lensApi';
import { hitBoxStyle } from './lensBoxStyle';
import {
  hitBoxesOf,
  interiorOf,
  type LensPressing,
  lensStack,
  pressableLensBoxes,
} from './lensHitBoxes';
import { applyLensOps, lensClosure, lensesOf } from './lensScene';
import type { LensIds, LensNodeData, LensScene, LoupePoint } from './lensTypes';
import { reticleFollower } from './reticleFollower';
import { ScopeOf } from './ScopeOf';
import { useFocusReports } from './useFocusReports';
import { useLensCanvasTarget } from './useLensCanvasTarget';
import { useLensShapes } from './useLensShapes';
import { useWheelPassThrough } from './useWheelPassThrough';

/** The camera a lens scene is drawn and picked through, in the px of the
 *  layer the lens canvas covers. */
export interface LensAttachment {
  /** A cached snapshot: the same object until the view changes, and a new one
   *  when it does. It is read as a `useSyncExternalStore` snapshot, so a fresh
   *  object on every call re-renders forever. */
  view(): View;
  subscribe(listener: () => void): () => void;
}

const IDENTITY: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };

/** Lenses stay put in lab-body px, whatever any trial's camera does. */
export const VIEWPORT_ATTACHMENT: LensAttachment = {
  view: () => IDENTITY,
  subscribe: () => () => {},
};

/** Props for `<LensOverlay>`. */
export interface LensOverlayProps<C> {
  /** The host owns it, and so owns whether it outlives the overlay. */
  scene: LensScene<C>;
  /** Default {@link VIEWPORT_ATTACHMENT}. A host attaching lenses to a pane
   *  passes that pane's camera. */
  attachment?: LensAttachment;
  /** What each lens can show inside its body. Without them no lens shows a render. */
  sources?: LensSources<C>;
  /** Names a comparison on the lens chrome. Default `String`. */
  describe?: (compare: C, at: LensDescribeContext) => string;
  /** What a lens with a readout switched on draws for the host's own readouts, such as Contrast. The Pixel grid is the
   *  lens's own. Called only while the lens has some readout on. */
  renderReadouts?: (props: LensReadoutProps<C>) => ReactNode;
  /** Called with the lens each new selection is on, or null when nothing is selected, and with the lens whose chrome
   *  a press lands on. */
  onFocusLens?: (lensId: string | null) => void;
  /** The positioned element the lenses cover when no lab surface is above: the layer portals into it, with a canvas
   *  of its own that fills it. Ignored under a surface, whose container they cover. */
  container?: HTMLElement | null;
  /** The lens riding the pointer, such as a latched Glass lens, or null. Nothing of it takes a press: it sits under the
   *  pointer, so it would take every press meant for what it is over, the toggle that turns it off included. */
  riding?: () => string | null;
}

const sameSize = (
  a: { width: number; height: number } | null,
  b: { width: number; height: number },
) => a !== null && a.width === b.width && a.height === b.height;

/** Where a lens aims on the page: its reticle center in client px, its pose through the view from the layer's own origin
 *  and at its scale, and that scale. */
function aimOnPage<C>(
  scene: LensScene<C>,
  lens: LensIds,
  view: View,
  layer: HTMLElement,
): { reticle: LoupePoint; slotScale: { x: number; y: number } } {
  // A size: how much the slot is enlarged, whichever way a reflection runs it.
  const signed = clientScaleOf(layer);
  const slotScale = { x: Math.abs(signed.x), y: Math.abs(signed.y) };
  const node = scene.get(lens.reticle);
  if (!node) return { reticle: { x: 0, y: 0 }, slotScale };
  const p = effectivePose(scene, node);
  const center = { x: p.x + p.width / 2, y: p.y + p.height / 2 };
  return { reticle: sceneToClient(layer, view, center), slotScale };
}

/** Registers the lens tile on the layer and keeps the layer's size, which is
 *  the canvas's, current with every frame the surface paints. With no surface,
 *  the layer covers `own` and takes its measured size. */
function useLensTile(layer: HTMLElement | null, redraw: () => void, own: HTMLElement | null) {
  const surface = useSurfaceOptional();
  const tile = `lab-loupe-${useId()}`;
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const ownRef = useMemo(() => ({ current: surface ? null : own }), [surface, own]);
  const measured = useElementSize(ownRef);
  const ownSize = useMemo(
    () =>
      measured.width > 0 && measured.height > 0
        ? { width: measured.width, height: measured.height }
        : null,
    [measured.width, measured.height],
  );
  useEffect(() => {
    if (!surface || !layer) return;
    return surface.registerTile(tile, layer);
  }, [surface, layer, tile]);
  useEffect(
    () =>
      surface?.registerPainter(tile, (rect) => {
        const next = { width: rect.width, height: rect.height };
        setSize((prev) => (sameSize(prev, next) ? prev : next));
        // After the surface commits the size: the renderer reads its size from
        // the last render, and a redraw landing first paints at the old one.
        return redraw;
      }),
    [surface, redraw, tile],
  );
  const container = useSurfaceContainer(surface);
  if (!surface) return { container: own, size: ownSize };
  return { container, size };
}

/** Resizes each reticle with its body, in the same undo entry, for the lens canvas below it. */
function ReticleFollower<C>({ scene }: { scene: LensScene<C> }) {
  const follower = useMemo(() => reticleFollower(scene), [scene]);
  useTransformFollower(() => follower);
  return null;
}

/**
 * The lens canvas's handle and what it adds to the canvas: the seam layer,
 * which claims a press on a split lens's seam so the drag reaches `loupe.seam`
 * rather than the body's move, and the `delete` and `loupe.seam` actions.
 */
function useLensCanvas<C>(
  scene: LensScene<C>,
  attachment: LensAttachment,
  pressing: () => LensPressing,
) {
  const sceneCanvas = useRef<SceneCanvasApi | null>(null);
  const redraw = useCallback(() => sceneCanvas.current?.requestRedraw(), []);
  const [preview] = useState(createSeamPreview);
  const latest = useLatest(pressing);
  useSyncExternalStore(preview.subscribe, preview.version, preview.version);
  const unregisterSeam = useRef<(() => void) | null>(null);
  const attachSceneCanvas = useCallback(
    (api: SceneCanvasApi | null) => {
      sceneCanvas.current = api;
      unregisterSeam.current?.();
      unregisterSeam.current = api
        ? api.registerLayer(seamLayer(scene, preview, () => latest.current()))
        : null;
    },
    [scene, preview, latest],
  );
  const actions = useMemo(
    () => ({
      delete: createDeleteAction({
        commit: (ids, deps) => commitDeleteToScene(lensClosure(scene, ids) as NodeId[], deps),
      }),
      'loupe.seam': seamAction(
        { scene, apply: (ops) => applyLensOps(scene, ops) },
        preview,
        attachment.view,
      ),
    }),
    [scene, preview, attachment],
  );
  // A reticle's size is its lens's patch, which the body and the factor set, so only a body takes resize handles.
  const selectTool = useMemo(
    () => ({
      resize: {
        resizable: (id: string) => scene.get(id as NodeId)?.data.role === 'lens-body',
        edgeHandles: false,
      },
    }),
    [scene],
  );
  return { redraw, preview, attachSceneCanvas, actions, selectTool };
}

/** The camera the lenses are drawn through, rendering again whenever it, the scene or a node's override changes. */
function useLensView<C>(scene: LensScene<C>, attachment: LensAttachment): View {
  useSyncExternalStore(scene.subscribe, scene.getVersion, scene.getVersion);
  // A Follow reticle moves through the scene's overrides, which bump no version.
  useSyncExternalStore(
    scene.overrides.subscribe,
    scene.overrides.getGeneration,
    scene.overrides.getGeneration,
  );
  return useSyncExternalStore(attachment.subscribe, attachment.view, attachment.view);
}

/** Renders again when `container` may have moved on the page: a reticle's client point is measured in a render, and
 *  nothing else renders one then. */
function useRenderOnMove(container: HTMLElement | null): void {
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  useEffect(() => (container ? watchMoves(container, refresh) : undefined), [container]);
}

/**
 * The lab's lenses: a scene painted into the surface's `top` buffer, on a
 * layer covering the whole surface container. The layer and its input element
 * take no input; each body, reticle and seam has a hit box inside the input element
 * that does, so a press on a lens bubbles to the dispatcher and a press
 * anywhere else falls through to the trials. The boxes and the interiors stack
 * in one order, the scene's paint order, so a press lands on the topmost lens.
 */
export function LensOverlay<C>({
  scene,
  attachment = VIEWPORT_ATTACHMENT,
  sources,
  describe = String,
  renderReadouts,
  onFocusLens,
  container: own = null,
  riding,
}: LensOverlayProps<C>) {
  const top = useSurfaceCanvas('top');
  const [layer, setLayer] = useState<HTMLDivElement | null>(null);
  const [input, setInput] = useState<HTMLDivElement | null>(null);
  const [lensActions, setLensActions] = useState<ActionsRegistry | null>(null);
  const release = useCallback(() => {
    lensActions?.activate();
    input?.focus();
  }, [lensActions, input]);
  // The interiors draw the dividers, and only over sources.
  const pressing = () => ({ rider: riding?.() ?? null, seams: sources !== undefined });
  const { redraw, preview, attachSceneCanvas, actions, selectTool } = useLensCanvas(
    scene,
    attachment,
    pressing,
  );
  const { container, size } = useLensTile(layer, redraw, own);
  const { canvas, attachOwn } = useLensCanvasTarget(top, size, redraw);
  const attachLayer = useLensShapes(scene, redraw, setLayer);

  const view = useLensView(scene, attachment);
  useEffect(() => attachment.subscribe(redraw), [attachment, redraw]);
  const selection = scene.getSelection();
  const selected = new Set(selection);
  const boxes = hitBoxesOf(scene, selected, view, preview);
  const pressed = pressing();
  const pressable = pressableLensBoxes(scene, boxes, pressed);
  const stack = lensStack(boxes);
  useRenderOnMove(boxes.length > 0 ? container : null);
  useWheelPassThrough(input, layer);

  const pressFocus = useFocusReports(scene, onFocusLens);

  if (!container) return null;
  const lenses = sources ? lensesOf(scene) : [];
  return createPortal(
    <div
      ref={attachLayer}
      className="lk-lens-layer"
      onPointerDownCapture={pressFocus.start}
      onPointerDown={pressFocus.end}
    >
      {attachOwn ? <canvas ref={attachOwn} className="lk-lens-own-canvas" /> : null}
      {/* Not before the layer lands: a reticle is placed from the layer's origin. */}
      {sources && layer
        ? boxes.map((b) => {
            const lens = b.role === 'lens-body' && lenses.find((l) => l.body === b.nodeId);
            return lens ? (
              <LensInterior
                key={lens.lensId}
                lens={lens}
                rect={interiorOf(b.rect, selected.has(b.nodeId as NodeId))}
                z={stack.interior(b)}
                {...aimOnPage(scene, lens, view, layer)}
                scene={scene}
                sources={sources}
                describe={describe}
                renderReadouts={renderReadouts}
                onFocus={onFocusLens}
                onRelease={release}
                preview={preview}
                riding={lens.lensId === pressed.rider}
              />
            ) : null;
          })
        : null}
      <div
        ref={setInput}
        className="lk-lens-input"
        role="application"
        aria-label="Lenses"
        // The dispatcher listens here, and undo and delete keys reach it only with focus. With no lens up it is no tab
        // stop, yet still takes focus, so undo can bring back a lens just deleted.
        tabIndex={boxes.length > 0 ? 0 : -1}
      >
        {pressable.map((b) => (
          <div
            key={`${b.role}:${b.nodeId}`}
            className="lk-lens-hit"
            data-node={b.nodeId}
            data-role={b.role}
            data-round={b.round ? '' : undefined}
            data-clip={b.clip ? '' : undefined}
            style={hitBoxStyle(b, stack.box(b))}
          />
        ))}
      </div>
      {canvas && input && size ? (
        <WeaselProvider isolate>
          <ReticleFollower scene={scene} />
          <SceneCanvas<LensNodeData<C>, 'lenses', RectPose>
            features={[presets.pick, presets.move, presets.transform, presets.edit]}
            ref={attachSceneCanvas}
            scene={scene}
            width={size.width}
            height={size.height}
            view={view}
            paintInto={{ canvas, x: 0, y: 0 }}
            inputElement={input}
            actions={actions}
            selectTool={selectTool}
            testHook={false}
          >
            <ScopeOf onScope={setLensActions} />
          </SceneCanvas>
        </WeaselProvider>
      ) : null}
    </div>,
    container,
  );
}
