import type { Dispatch, SetStateAction } from 'react';
import { HOME_VIEW, fitViewToBounds, useEnteredGroup, type Scene } from '@weasel-js/core';
import { useCommand } from '@weasel-js/routing/react';
import type { NodeId } from '@weasel-js/routing';
import type { View } from '@weasel-js/geom';
import { useNewCommand, useOpenCommand, useSaveCommand, type DocPages } from '@weasel-js/editor';
import { icon } from '../../icons.gen';
import type { StoatLayer, StoatData } from '../27-clipboard/model';
import { PAGE_SIZE, loadFirstDocument } from './document';
import { canRecolor, recolor } from '../27-clipboard/edits';
import { dropOpens, openFromFile, saveToFile } from '../32-editor/file';
import { MOVE_STEP, canMoveDown, reachOfPages } from '../05-tree/reach';
import { zoomWithin } from '../03-view/zoomWithin';

/** How far the main canvas zooms by its own range: 25% to 400%. */
const ZOOM_RANGE = { min: 0.25, max: 4 };
/** The margin the frame leaves around a page it fits, in CSS pixels: `usePages`' and `usePageFit`'s default. */
const FIT_PADDING = 24;

/** How far the main canvas zooms, by its wheel, keys, and pinch and by the zoom commands alike: 25% to 400%, widened
 *  to take in the scale the frame fits each page at in a canvas of `canvasSize`. One range, so a command never undoes
 *  a zoom the canvas made, and fitting a page leaves the view inside it. */
export function zoomLimitsOf(
  placed: DocPages['placed'], canvasSize: { width: number; height: number },
): { min: number; max: number } {
  let { min, max } = ZOOM_RANGE;
  // A canvas not yet measured fits nothing, and the frame fits no page in it either.
  if (!(canvasSize.width > 0 && canvasSize.height > 0)) return { min, max };
  for (const page of placed) {
    const fit = fitViewToBounds(page, canvasSize, HOME_VIEW, { padding: FIT_PADDING });
    if (fit === null) continue;
    min = Math.min(min, fit.scale.x);
    max = Math.max(max, fit.scale.x);
  }
  return { min, max };
}
/** How far one "Turn group" turns it: 15 degrees. */
const TURN = Math.PI / 12;

interface CommandsOf {
  scene: Scene<StoatData, StoatLayer>;
  /** Sets the main canvas's view, which Stoat holds. */
  onView: Dispatch<SetStateAction<View>>;
  /** The main canvas's size in CSS pixels. */
  canvasSize: { width: number; height: number };
  /** How far the zoom commands zoom: the canvas's own range ({@link zoomLimitsOf}). */
  zoom: { min: number; max: number };
  /** The scene's pages, from the frame. Fit page fits the one the view is on. */
  pages: DocPages;
  /** The group "Move group" and "Turn group" write to. */
  group: NodeId;
  /** Where New and Open report what they did, for the status line. */
  report: (status: string) => void;
  /** Told that the scene holds another document: a new one, or a file's. */
  onDocument: () => void;
}

/** Stoat's own commands, each an action registered at the app's root: the menu bar's rows and the toolbars' buttons
 *  name them by id, and neither holds a click handler. One with a glyph is drawn by it on a toolbar. A command reads
 *  its callback afresh each time it runs, so it acts on the pages as they are then. */
export function useCommands({ scene, onView, canvasSize, zoom, pages, group, report, onDocument }: CommandsOf): void {
  // A load keeps the selected ids the new document has too, and every Stoat document starts from the same ones. Each
  // is another node now, so nothing stays selected, and no group stays entered: the canvases share one entered-group
  // store for the scene, which a load does not replace, and it would find the new document's group by the old id.
  const entered = useEnteredGroup(scene);
  const replaced = () => {
    scene.setSelection([]);
    entered.leaveAll();
    onDocument();
  };
  // The frame's file hooks are `useCommand` with the usual key bound: Alt+N, Mod+O, and Mod+S. What each command
  // does is still Stoat's: the frame knows nothing of the file's format, or of where it is kept.
  useNewCommand('stoat.new', 'New', () => {
    // A file still being read would replace the new document when it arrived.
    dropOpens(scene);
    loadFirstDocument(scene);
    report('New document');
    replaced();
  }, { icon: icon('ui:page') });
  useOpenCommand('stoat.open', 'Open', () => void openFromFile(scene).then((opened) => {
    // Another document has been asked for since, and it reports for itself.
    if (!opened) return;
    report(opened.status);
    if (opened.loaded) replaced();
  }), { icon: icon('ui:open') });
  useSaveCommand('stoat.save', 'Save', () => saveToFile(scene), { icon: icon('ui:save') });
  // The zoom commands zoom about the canvas's center. A view the range has since moved past (the canvas grew after a
  // fit) stays put rather than be clamped back, which would zoom the other way.
  const zoomBy = (factor: number) => onView((view) => (
    zoomWithin(view, { x: canvasSize.width / 2, y: canvasSize.height / 2 }, factor, zoom)
  ));
  useCommand('stoat.zoomIn', 'Zoom in', () => zoomBy(1.25), { icon: icon('ui:zoomIn') });
  useCommand('stoat.zoomOut', 'Zoom out', () => zoomBy(1 / 1.25), { icon: icon('ui:zoomOut') });
  // The page the view shows most of, or the last it did, fitted whole. Going to another page is the frame's.
  useCommand('stoat.fitPage', 'Fit page', () => {
    if (pages.shown) pages.goTo(pages.shown.id);
  }, { icon: icon('ui:fit') });
  useCommand('stoat.actualSize', '100%', () => onView(HOME_VIEW), { icon: icon('ui:reset') });
  useCommand('stoat.recolor', 'Recolor', () => recolor(scene), { enabled: () => canRecolor(scene) });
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
    const reach = reachOfPages(pages.placed, { x: 0, y: 0, ...PAGE_SIZE });
    return canMoveDown(scene, group, reach) || 'Moving the group further would take it out of view';
  };
  useCommand(
    'stoat.moveGroup', 'Move group',
    () => { if (canMoveGroup() === true) poseGroup('Move group', (pose) => ({ y: pose.y + MOVE_STEP })); },
    { enabled: canMoveGroup },
  );
  useCommand(
    'stoat.turnGroup', 'Turn group',
    () => poseGroup('Turn group', (pose) => ({ rotation: (pose.rotation ?? 0) + TURN })),
    { enabled: canPoseGroup },
  );
}
