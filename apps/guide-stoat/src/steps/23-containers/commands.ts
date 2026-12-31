import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import {
  HOME_VIEW, addPage, adjacentPage, nextPageId, pagesOf, type PlacedPage, type Scene, type SceneCanvasApi,
  type SceneCanvasViewport,
} from '@weasel-js/core';
import { defineAction, type Action, type NodeId } from '@weasel-js/routing';
import { useActionsRegistry } from '@weasel-js/routing/react';
import type { View } from '@weasel-js/geom';
import { icon } from '../../icons.gen';
import { canAddPage } from './canAddPage';
import type { StoatLayer, StoatData } from './model';
import { PAGE_SIZE } from './document';
import { canRecolor, recolor } from './edits';
import { openFromFile, saveToFile } from './file';
import { shownPage, viewForPage } from './pages';
import { MOVE_STEP, canMoveDown, reachOfPages } from '../05-tree/reach';
import { zoomWithin } from '../03-view/zoomWithin';

/** How far the zoom commands may zoom: 25% to 400%. */
const ZOOM_LIMITS = { min: 0.25, max: 4 };
/** The main canvas's own ways to zoom, the wheel, the zoom keys, and a pinch, held to what the commands are. */
export const VIEWPORT: SceneCanvasViewport = { zoom: ZOOM_LIMITS, touchZoom: ZOOM_LIMITS };
/** How far one "Turn group" turns it: 15 degrees. */
const TURN = Math.PI / 12;

interface CommandsOf {
  scene: Scene<StoatData, StoatLayer>;
  /** The canvas whose view the View commands set, once it has mounted. */
  canvas: SceneCanvasApi | null;
  /** The shown pages, where the page run's layout put them, which Fit page and Next page choose from. A hidden page,
   *  or one under a hidden page run or layer, is left out, so neither command goes to one. */
  pages: readonly PlacedPage[];
  /** Fits the canvas's view once the canvas and its camera agree on its size (`usePageFit`). */
  fitView: FitView;
  /** The group "Move group" and "Turn group" write to. */
  group: NodeId;
  /** Where Open reports what it did, for the status line. */
  report: (status: string) => void;
  /** Called once Open has replaced the document, before its history is put back: not for a failed, canceled, or
   *  overtaken Open. */
  didLoad: () => void;
}

type Size = { width: number; height: number };
/** Asks for a view worked out from the one there is and the canvas's size. */
export type FitView = (fit: (view: View, size: Size) => View) => void;

/** A canvas's size in CSS pixels, which its stage in `Stoat.css` sets: the size its camera clamps the view against,
 *  which a resize observer brings a frame after layout, and its laid-out size until the camera has measured it. */
function sizeOf(canvas: SceneCanvasApi): Size {
  const { width, height } = canvas.getSurfaceRect();
  if (width > 0 && height > 0) return { width, height };
  return { width: canvas.element?.clientWidth ?? 0, height: canvas.element?.clientHeight ?? 0 };
}

/**
 * Fits the canvas's view to its size. The camera clamps a view against the size it has measured, which a resize
 * observer brings a frame after layout, so a fit asked for while that differs from the laid-out size waits, and is
 * taken on the first frame where the two agree. A view change in between, other than one a resize made, drops it.
 */
export function usePageFit(canvas: SceneCanvasApi | null): FitView {
  const pending = useRef<{ fit: (view: View, size: Size) => View; from: View; at: Size } | null>(null);
  const settle = useCallback((on: SceneCanvasApi) => {
    const asked = pending.current;
    const element = on.element;
    if (!asked || !element) return;
    const laid = { width: element.clientWidth, height: element.clientHeight };
    const measured = sizeOf(on);
    const view = on.getView();
    if (measured.width !== asked.at.width || measured.height !== asked.at.height) {
      // The camera measured a new size and may have clamped the view to it: that is not the person's change.
      pending.current = { ...asked, from: view, at: measured };
    } else if (!sameView(view, asked.from)) {
      pending.current = null;
      return;
    }
    if (laid.width === 0 || laid.height === 0) return;
    if (laid.width !== measured.width || laid.height !== measured.height) return;
    pending.current = null;
    on.setView((now) => asked.fit(now, laid));
  }, []);
  useEffect(() => {
    if (!canvas) return;
    return canvas.subscribeBeforePaint(() => settle(canvas));
  }, [canvas, settle]);
  return useCallback((fit) => {
    if (!canvas) return;
    pending.current = { fit, from: canvas.getView(), at: sizeOf(canvas) };
    settle(canvas);
    if (pending.current) canvas.requestRedraw();
  }, [canvas, settle]);
}

const sameView = (a: View, b: View) => a.x === b.x && a.y === b.y && a.scale.x === b.scale.x && a.scale.y === b.scale.y;

/** Opens the canvas on the first page, whole, once the layout around it has `settled`, at the size it is laid out
 *  at. A later resize, or a change to the pages, keeps the view, and so does a new handle on the same canvas. */
export function useOpeningFit(
  canvas: SceneCanvasApi | null, pages: readonly PlacedPage[], settled: boolean, fitView: FitView,
): void {
  const fitted = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (!settled || !canvas?.element || canvas.element === fitted.current) return;
    fitted.current = canvas.element;
    fitView((view, size) => viewForPage(adjacentPage(pages, null, 1), size, view));
  }, [canvas, pages, settled, fitView]);
}

/** Stoat's own commands, each an action: the menu bar's rows and the toolbar's buttons name them by id, and neither
 *  holds a click handler. One with a glyph is drawn by it on the toolbar. */
function commandsOf({ scene, canvas, pages, fitView, group, report, didLoad }: CommandsOf): Action[] {
  // The zoom commands zoom about the canvas's center, at the size the canvas has now.
  const zoomBy = (factor: number) => {
    if (!canvas) return;
    const { width, height } = sizeOf(canvas);
    canvas.setView((view) => zoomWithin(view, { x: width / 2, y: height / 2 }, factor, ZOOM_LIMITS));
  };
  // Fits a page chosen from the one the canvas shows most of: that page itself, or the next in page order.
  const show = (pick: (shown: PlacedPage | null) => PlacedPage | null) => {
    fitView((view, size) => viewForPage(pick(shownPage(pages, view, size)), size, view));
  };
  // Every page hidden, or none at all, leaves nothing to fit.
  const hasPage = () => pages.length > 0 || 'No page is shown';
  // One write to the group's pose moves or turns everything in it. Ungrouping it removes the group and locking it
  // freezes it, and these refuse.
  const canPoseGroup = () => {
    if (scene.get(group)?.kind !== 'group') return 'The group is gone';
    return !scene.isLocked(group) || 'The group is locked';
  };
  const poseGroup = (label: string, change: (pose: NonNullable<ReturnType<typeof scene.get>>['pose']) => object) => {
    if (canPoseGroup() !== true) return;
    const pose = scene.get(group)!.pose;
    scene.batch(label, () => scene.setPose(group, { ...pose, ...change(pose) }));
  };
  // A move that would take the group past where the view can pan is refused, so it can always be found again.
  const canMoveGroup = () => {
    const posable = canPoseGroup();
    if (posable !== true) return posable;
    const reach = reachOfPages(pages, { x: 0, y: 0, ...PAGE_SIZE });
    return canMoveDown(scene, group, reach) || 'Moving the group further would take it out of view';
  };
  return [
    defineAction({
      id: 'stoat.save', label: 'Save', icon: icon('ui:save'),
      invoker: { timing: 'immediate', run: () => saveToFile(scene) },
    }),
    defineAction({
      id: 'stoat.open', label: 'Open', icon: icon('ui:open'),
      invoker: {
        timing: 'immediate',
        run: () => void openFromFile(scene, didLoad).then((status) => { if (status !== null) report(status); }),
      },
    }),
    defineAction({
      id: 'stoat.zoomIn', label: 'Zoom in', icon: icon('ui:zoomIn'),
      invoker: { timing: 'immediate', run: () => zoomBy(1.25) },
    }),
    defineAction({
      id: 'stoat.zoomOut', label: 'Zoom out', icon: icon('ui:zoomOut'),
      invoker: { timing: 'immediate', run: () => zoomBy(1 / 1.25) },
    }),
    defineAction({
      id: 'stoat.fitPage', label: 'Fit page', icon: icon('ui:fit'),
      invoker: { timing: 'immediate', run: () => show((shown) => shown) },
      enabled: hasPage,
    }),
    defineAction({
      id: 'stoat.actualSize', label: '100%', icon: icon('ui:reset'),
      invoker: { timing: 'immediate', run: () => canvas?.setView(HOME_VIEW) },
    }),
    defineAction({
      id: 'stoat.nextPage', label: 'Next page', icon: icon('ui:pageNext'),
      invoker: {
        timing: 'immediate', run: () => show((shown) => adjacentPage(pages, shown?.id ?? null, 1, { wrap: true })),
      },
      enabled: hasPage,
    }),
    // A page edit is one undo entry. The page run's layout places the new page after the last.
    defineAction({
      id: 'stoat.addPage', label: 'Add page', icon: icon('ui:page'),
      invoker: {
        timing: 'immediate',
        run: () => {
          if (canAddPage(scene) !== true) return;
          addPage(scene, { id: nextPageId(pagesOf(scene)?.pages ?? []), ...PAGE_SIZE });
        },
      },
      enabled: () => canAddPage(scene),
    }),
    defineAction({
      id: 'stoat.recolor', label: 'Recolor',
      invoker: { timing: 'immediate', run: () => recolor(scene) },
      enabled: () => canRecolor(scene),
    }),
    defineAction({
      id: 'stoat.moveGroup', label: 'Move group',
      invoker: {
        timing: 'immediate',
        run: () => { if (canMoveGroup() === true) poseGroup('Move group', (pose) => ({ y: pose.y + MOVE_STEP })); },
      },
      enabled: canMoveGroup,
    }),
    defineAction({
      id: 'stoat.turnGroup', label: 'Turn group',
      invoker: { timing: 'immediate', run: () => poseGroup('Turn group', (pose) => ({ rotation: (pose.rotation ?? 0) + TURN })) },
      enabled: canPoseGroup,
    }),
  ];
}

/** Registers Stoat's commands for the component's lifetime, and again when the canvas they act on mounts or the
 *  pages move. */
export function useCommands({ scene, canvas, pages, fitView, group, report, didLoad }: CommandsOf): void {
  const registry = useActionsRegistry();
  useEffect(() => {
    if (!registry) return;
    const actions = commandsOf({ scene, canvas, pages, fitView, group, report, didLoad });
    const disposers = actions.map((action) => registry.register(action));
    return () => disposers.forEach((dispose) => { dispose(); });
  }, [registry, scene, canvas, pages, fitView, group, report, didLoad]);
}
