import { SceneCanvas, WeaselProvider } from '@weasel-js/core';
import { useLatest } from '@weasel-js/react';
import {
  type CSSProperties,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { LabStoreContext } from '../../state/context';
import {
  useSurfaceCanvas,
  useSurfaceContainer,
  useSurfaceOptional,
  useTileId,
  useTileInScope,
} from '../../surface/useSurfaceTile';
import { createMarkDrawOne, type MarkDrawOptions, resolveMarkStyle } from '../export/drawOne';
import type { WorldRect } from '../markModel/frac';
import { fitMarksToContent } from '../markModel/markContent';
import type { MarkScene } from '../records/store';
import { MarkTextEditDep, useMarkTextEdit, withoutGlyphs } from '../tools/markTextEdit';
import { useMarkTools } from '../tools/markTools';
import { ToolBridge } from '../tools/toolBridge';
import { annotationToolInfo } from '../tools/toolMap';
import type { AnnotationData, AnnotationMeaning, AnnotationTarget } from '../types';
import { useOverlayCanvas } from './overlayCanvas';
import { useOverlayPlacement, useOverlayView } from './overlayPlacement';
import { useOverlayTile } from './overlayTile';
import { useWheelHandOff } from './wheelScroll';

export { insertedGeometry } from '../tools/markTools';

/** Props for `<AnnotationOverlay>`. */
export interface AnnotationOverlayProps {
  target: AnnotationTarget;
  /** This target's own mark scene, as `AnnotationsApi.openScene(target.id)` gives it. Never one shared by several
   *  targets: the pane hit-tests, marquees and paints every mark in the scene it is given. */
  scene: MarkScene;
  /** Snapshotted onto each new mark, so staleness can be answered later. */
  config: unknown;
  /** The trial's resolved tool slot. */
  activeToolId: string | null;
  /** The instrument's vocabulary, for a status's color. */
  meaning?: AnnotationMeaning;
}

/**
 * One target's drawing surface: a transparent box over the part of the
 * target's element that shows, taking the input, and a `<SceneCanvas>`
 * painting into the lab's shared buffer at that box's rect. Marks are placed
 * against the whole element, so one that runs past a clipping ancestor is cut
 * there, and a target wholly out of sight draws nothing and takes no press.
 *
 * The box is portalled into the surface container because that is what tile
 * rects are measured against; positioning it among the instrument's own DOM
 * would put it in whatever positioning context happened to be there.
 */
export function AnnotationOverlay({
  target,
  scene,
  config,
  activeToolId,
  meaning,
}: AnnotationOverlayProps) {
  const surface = useSurfaceOptional();
  const canvas = useSurfaceCanvas();
  const [input, setInput] = useState<HTMLDivElement | null>(null);

  const markTools = useMarkTools(target, activeToolId, config);
  // Before the canvas paints or takes a press: marks hold their fractions through a change of `content`.
  const { width: contentWidth, height: contentHeight } = target.content;
  useLayoutEffect(() => {
    fitMarksToContent(scene, { width: contentWidth, height: contentHeight });
  }, [scene, contentWidth, contentHeight]);
  // The rail reads the lab's tool slot, so a tool the pane's own keymap picks is written there.
  const lab = useContext(LabStoreContext);
  const setLabTool = useCallback((tool: string) => lab?.store.getState().setLabTool(tool), [lab]);

  const id = target.id;
  // The surface's tile namespace is the whole lab's, and every trial of an
  // instrument declares the same target ids — so the tile is registered under
  // the trial-scoped key, not under `id`.
  const tileId = useTileId(id);
  // Out of scope while another trial is expanded: nothing paints this tile
  // then, and its box would sit over the expanded one.
  const inScope = useTileInScope(tileId);
  const registered = useOverlayTile(surface, tileId, target.ref);
  const { attach, redraw, repaintFor } = useOverlayCanvas(surface, tileId, canvas);
  useWheelHandOff(input, target.ref);
  const container = useSurfaceContainer(surface);
  const placement = useOverlayPlacement(surface, tileId, repaintFor, registered);
  const view = useOverlayView(target, placement, redraw);

  const drawOptions: MarkDrawOptions = {
    content: target.content,
    positionDependsOn: target.positionDependsOn,
    positionValues: target.positionValues,
    config,
    meaning,
  };
  // The text editor's overlay mounts in a box of its own over the input box, and projects through the pane's camera.
  const [editHost, setEditHost] = useState<HTMLDivElement | null>(null);
  const viewNow = useLatest(view);
  const drawNow = useLatest(drawOptions);
  const textEdit = useMarkTextEdit(scene, editHost, {
    view: () => viewNow.current,
    colorOf: (d) => resolveMarkStyle(d, drawNow.current).color ?? d.color,
  });
  const editing = textEdit.editingId;
  // biome-ignore lint/correctness/useExhaustiveDependencies: `editing` is the signal: what the pane paints changes with it
  useEffect(() => {
    redraw();
  }, [editing, redraw]);

  // A rail tool that makes no marks leaves the pane out of input altogether: no press, no tab stop, no keymap.
  const idle = !annotationToolInfo(activeToolId);
  useEffect(() => {
    if (idle && input && input.ownerDocument.activeElement === input) input.blur();
  }, [idle, input]);

  if (!container || !placement || !view) return null;
  const { visible } = placement;

  const markDraw = createMarkDrawOne(drawOptions);
  // The editor's overlay stands in for the glyphs of the mark it has open.
  const drawOne: typeof markDraw =
    editing === null
      ? markDraw
      : (node, pose, v) =>
          String(node.id) === editing
            ? withoutGlyphs(markDraw(node, pose, v))
            : markDraw(node, pose, v);

  // A measured rect has nowhere to live but the element's own style. Set as
  // custom properties, which the stylesheet reads — the sanctioned use.
  const box = {
    ['--lk-anno-x' as string]: `${visible.x}px`,
    ['--lk-anno-y' as string]: `${visible.y}px`,
    ['--lk-anno-w' as string]: `${visible.width}px`,
    ['--lk-anno-h' as string]: `${visible.height}px`,
  } as CSSProperties;

  return createPortal(
    <>
      <div
        ref={setInput}
        className="lk-annotate__input"
        data-annotation-target={id}
        // Pass-through while the rail holds a tool that makes no marks, so the
        // instrument under the overlay stays clickable.
        data-idle={idle ? '' : undefined}
        hidden={!inScope || !(visible.width > 0 && visible.height > 0)}
        role="application"
        aria-label={`Annotations on ${id}`}
        // A region with its own keymap: the gesture dispatcher listens here, so without focus no tool's key binding fires.
        tabIndex={idle ? undefined : 0}
        style={box}
      />
      <div
        ref={setEditHost}
        className="lk-annotate__edit"
        hidden={!inScope || !(visible.width > 0 && visible.height > 0)}
        style={box}
      />
      {canvas && input ? (
        // Isolated so each pane keeps its own selection and tool.
        <WeaselProvider isolate>
          <ToolBridge
            toolId={annotationToolInfo(activeToolId)?.weaselTool ?? 'select'}
            onActivate={setLabTool}
          />
          <SceneCanvas<AnnotationData, 'marks', WorldRect>
            ref={attach}
            scene={scene}
            width={visible.width}
            height={visible.height}
            view={view}
            paintInto={{ canvas, x: visible.x, y: visible.y }}
            inputElement={input}
            {...markTools}
            layers={{ scene: { drawOne } }}
          >
            <MarkTextEditDep edit={textEdit} />
          </SceneCanvas>
        </WeaselProvider>
      ) : null}
    </>,
    container,
  );
}
