import {
  type ActionsRegistry,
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
import { useElementSize } from '@weasel-js/routing/react';
import {
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { createPortal } from 'react-dom';
import { useSurfaceCanvas, useSurfaceOptional } from '../../surface/useSurfaceTile';
import type { LensDescribeContext, LensSlotProps, LensSources } from '../sources/lensSource';
import { createSeamPreview, type SeamPreview, seamAction, seamLayer, seamOf } from './compare';
import { LensChrome } from './LensChrome';
import { LensSlot } from './LensSlot';
import { LensZoom } from './LensZoom';
import { sceneToClient } from './lensApi';
import { boxStyle, hitBoxStyle } from './lensBoxStyle';
import { createLensCells, LensCellsContext } from './lensCells';
import {
  HANDLE_SLOP,
  hitBoxesOf,
  interiorOf,
  type LensHitBox,
  pressableLensBoxes,
} from './lensHitBoxes';
import { applyLensOps, lensClosure, lensesOf, settingsOf } from './lensScene';
import { RIM_PX } from './lensShapes';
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
  /** The lens riding the pointer, such as a latched Glass lens, or null. Its body takes no press: it sits under the
   *  pointer, so it would take every press meant for what it is over, the toggle that turns it off included. */
  riding?: () => string | null;
}

/** What a host's readouts are drawn from: the lens's slot props, and the lens's interior, which holds whatever its
 *  sources attached, such as a host's copy of a story. Null until the interior has mounted. */
export interface LensReadoutProps<C> extends LensSlotProps<C> {
  interior: HTMLElement | null;
}

const sameSize = (
  a: { width: number; height: number } | null,
  b: { width: number; height: number },
) => a !== null && a.width === b.width && a.height === b.height;

function LensInterior<C>({
  lens,
  rect,
  reticle,
  scene,
  sources,
  describe,
  renderReadouts,
  onFocus,
  onRelease,
  preview,
}: {
  lens: LensIds;
  rect: LensHitBox['rect'];
  reticle: LoupePoint;
  scene: LensScene<C>;
  sources: LensSources<C>;
  describe: (compare: C, at: LensDescribeContext) => string;
  renderReadouts: ((props: LensReadoutProps<C>) => ReactNode) | undefined;
  onFocus: ((lensId: string) => void) | undefined;
  /** Hands the keys back to the lens canvas and focus to its input element, as a press on a lens would. */
  onRelease: () => void;
  preview: SeamPreview;
}) {
  const [cells] = useState(createLensCells);
  const [interior, setInterior] = useState<HTMLDivElement | null>(null);
  const settings = settingsOf(scene, lens.lensId);
  if (!settings) return null;
  const props = {
    lens,
    settings: { ...settings, seam: seamOf(settings, preview, lens.lensId) },
    sources,
    reticle,
    size: { width: rect.width, height: rect.height },
    describe,
  };
  return (
    <div
      ref={setInterior}
      className="lk-lens-interior"
      data-lens={lens.lensId}
      data-shape={settings.shape}
      style={{
        ...boxStyle(rect),
        ['--lk-lens-slop' as string]: `${HANDLE_SLOP}px`,
        ['--lk-lens-rim-in' as string]: `${RIM_PX / 2}px`,
      }}
    >
      <LensCellsContext.Provider value={cells}>
        <LensSlot {...props} />
        {renderReadouts && settings.readouts.length > 0 ? (
          <div className="lk-lens-readouts">{renderReadouts({ ...props, interior })}</div>
        ) : null}
        <LensChrome
          {...props}
          {...(onFocus ? { onFocus } : {})}
          hostReadouts={renderReadouts !== undefined}
        />
      </LensCellsContext.Provider>
      <LensZoom
        scene={scene}
        lensId={lens.lensId}
        factor={settings.factor}
        shape={settings.shape}
        size={props.size}
        {...(onFocus ? { onFocus } : {})}
        onRelease={onRelease}
      />
    </div>
  );
}

/** A lens's reticle center in client px: its pose through the view, from the layer's own origin and at its scale. */
function reticleClient<C>(
  scene: LensScene<C>,
  lens: LensIds,
  view: View,
  layer: HTMLElement,
): LoupePoint {
  const node = scene.get(lens.reticle);
  if (!node) return { x: 0, y: 0 };
  const p = effectivePose(scene, node);
  return sceneToClient(layer, view, { x: p.x + p.width / 2, y: p.y + p.height / 2 });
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
  if (!surface) return { container: own, size: ownSize };
  return { container: surface.getContainer(), size };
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
function useLensCanvas<C>(scene: LensScene<C>, riding: (() => string | null) | undefined) {
  const sceneCanvas = useRef<SceneCanvasApi | null>(null);
  const redraw = useCallback(() => sceneCanvas.current?.requestRedraw(), []);
  const [preview] = useState(createSeamPreview);
  useSyncExternalStore(preview.subscribe, preview.version, preview.version);
  const unregisterSeam = useRef<(() => void) | null>(null);
  const attachSceneCanvas = useCallback(
    (api: SceneCanvasApi | null) => {
      sceneCanvas.current = api;
      unregisterSeam.current?.();
      unregisterSeam.current = api ? api.registerLayer(seamLayer(scene, preview, riding)) : null;
    },
    [scene, preview, riding],
  );
  const actions = useMemo(
    () => ({
      delete: createDeleteAction({
        commit: (ids, deps) => commitDeleteToScene(lensClosure(scene, ids) as NodeId[], deps),
      }),
      'loupe.seam': seamAction({ scene, apply: (ops) => applyLensOps(scene, ops) }, preview),
    }),
    [scene, preview],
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

/**
 * The lab's lenses: a scene painted into the surface's `top` buffer, on a
 * layer covering the whole surface container. The layer and its input element
 * take no input; each body, reticle and seam has a hit box inside the input element
 * that does, so a press on a lens bubbles to the dispatcher and a press
 * anywhere else falls through to the trials.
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
  const { redraw, preview, attachSceneCanvas, actions, selectTool } = useLensCanvas(scene, riding);
  const { container, size } = useLensTile(layer, redraw, own);
  const { canvas, attachOwn } = useLensCanvasTarget(top, size, redraw);
  const attachLayer = useLensShapes(scene, redraw, setLayer);

  useSyncExternalStore(scene.subscribe, scene.getVersion, scene.getVersion);
  // A Follow reticle moves through the scene's overrides, which bump no version.
  useSyncExternalStore(
    scene.overrides.subscribe,
    scene.overrides.getGeneration,
    scene.overrides.getGeneration,
  );
  const view = useSyncExternalStore(attachment.subscribe, attachment.view, attachment.view);
  useEffect(() => attachment.subscribe(redraw), [attachment, redraw]);
  const selection = scene.getSelection();
  const selected = new Set(selection);
  const boxes = hitBoxesOf(scene, selected, view, preview);
  const pressable = pressableLensBoxes(scene, boxes, riding?.() ?? null);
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
                reticle={reticleClient(scene, lens, view, layer)}
                scene={scene}
                sources={sources}
                describe={describe}
                renderReadouts={renderReadouts}
                onFocus={onFocusLens}
                onRelease={release}
                preview={preview}
              />
            ) : null;
          })
        : null}
      <div
        ref={setInput}
        className="lk-lens-input"
        role="application"
        aria-label="Lenses"
        // biome-ignore lint/a11y/noNoninteractiveTabindex: role="application" is the interactive case — the dispatcher listens here, and undo and delete keys reach it only with focus.
        tabIndex={0}
      >
        {pressable.map((b) => (
          <div
            key={`${b.role}:${b.nodeId}`}
            className="lk-lens-hit"
            data-node={b.nodeId}
            data-role={b.role}
            data-round={b.round ? '' : undefined}
            data-clip={b.clip ? '' : undefined}
            style={hitBoxStyle(b)}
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
