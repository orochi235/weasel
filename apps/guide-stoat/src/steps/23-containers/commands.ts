import { useEffect, useLayoutEffect, useRef } from 'react';
import {
  HOME_VIEW, addPage, adjacentPage, defineAction, nextPageId, pagesOf, useActionsRegistry, type Action,
  type NodeId, type PlacedPage, type Scene, type SceneCanvasApi,
} from '@weasel-js/core';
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
/** How far one "Turn group" turns it: 15 degrees. */
const TURN = Math.PI / 12;

interface CommandsOf {
  scene: Scene<StoatData, StoatLayer>;
  /** The canvas whose view the View commands set, once it has mounted. */
  canvas: SceneCanvasApi | null;
  /** The shown pages, where the page run's layout put them, which Fit page and Next page choose from. A hidden page,
   *  or one under a hidden page run or layer, is left out, so neither command goes to one. */
  pages: readonly PlacedPage[];
  /** The group "Move group" and "Turn group" write to. */
  group: NodeId;
  /** Where Open reports what it did, for the status line. */
  report: (status: string) => void;
}

/** A canvas's size in CSS pixels, which its stage in `Stoat.css` sets: the size its camera clamps the view against,
 *  which a resize observer brings a frame after layout, and its laid-out size until the camera has measured it. */
function sizeOf(canvas: SceneCanvasApi): { width: number; height: number } {
  const { width, height } = canvas.getSurfaceRect();
  if (width > 0 && height > 0) return { width, height };
  return { width: canvas.element?.clientWidth ?? 0, height: canvas.element?.clientHeight ?? 0 };
}

/** Opens the canvas on the first page, whole. The canvas fills its stage, so its size is known only once it is laid
 *  out. A later resize, or a change to the pages, keeps the view, and so does a new handle on the same canvas. */
export function useOpeningFit(canvas: SceneCanvasApi | null, pages: readonly PlacedPage[]): void {
  const fitted = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (!canvas?.element || canvas.element === fitted.current) return;
    const size = sizeOf(canvas);
    if (size.width === 0 || size.height === 0) return;
    fitted.current = canvas.element;
    canvas.setView((view) => viewForPage(adjacentPage(pages, null, 1), size, view));
  }, [canvas, pages]);
}

/** Stoat's own commands, each an action: the menu bar's rows and the toolbar's buttons name them by id, and neither
 *  holds a click handler. One with a glyph is drawn by it on the toolbar. */
function commandsOf({ scene, canvas, pages, group, report }: CommandsOf): Action[] {
  // The zoom commands zoom about the canvas's center, at the size the canvas has now.
  const zoomBy = (factor: number) => {
    if (!canvas) return;
    const { width, height } = sizeOf(canvas);
    canvas.setView((view) => zoomWithin(view, { x: width / 2, y: height / 2 }, factor, ZOOM_LIMITS));
  };
  // Fits a page chosen from the one the canvas shows most of: that page itself, or the next in page order.
  const show = (pick: (shown: PlacedPage | null) => PlacedPage | null) => {
    if (!canvas) return;
    const size = sizeOf(canvas);
    if (size.width === 0 || size.height === 0) return;
    canvas.setView((view) => viewForPage(pick(shownPage(pages, view, size)), size, view));
  };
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
      invoker: { timing: 'immediate', run: () => void openFromFile(scene).then((status) => { if (status !== null) report(status); }) },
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
export function useCommands({ scene, canvas, pages, group, report }: CommandsOf): void {
  const registry = useActionsRegistry();
  useEffect(() => {
    if (!registry) return;
    const disposers = commandsOf({ scene, canvas, pages, group, report }).map((action) => registry.register(action));
    return () => disposers.forEach((dispose) => { dispose(); });
  }, [registry, scene, canvas, pages, group, report]);
}
