import type { Dispatch, SetStateAction } from 'react';
import { HOME_VIEW, clampView, fitViewToPage, useEnteredGroup, type ClampBounds, type Scene } from '@weasel-js/core';
import { useCommand } from '@weasel-js/routing/react';
import type { NodeId } from '@weasel-js/routing';
import type { View } from '@weasel-js/geom';
import { useNewCommand, useOpenCommand, useSaveCommand, type DocPages } from '@weasel-js/editor';
import { icon } from '../../icons.gen';
import type { StoatLayer, StoatData } from './model';
import { loadFirstDocument } from './document';
import { canRecolor, recolor } from './edits';
import { dropOpens, openFromFile, saveToFile } from './file';
import { LEAST_ZOOM, loadLargeDocument } from './large';
import { MOVE_STEP, canMoveDown } from '../05-tree/reach';
import { zoomWithin } from '../03-view/zoomWithin';

/** How far the main canvas zooms, by its wheel, keys, and pinch and by the zoom commands alike: from 2% to the kit's
 *  own most, 800%. One range, so a command never undoes a zoom the canvas made. */
export const ZOOM_LIMITS = { min: LEAST_ZOOM };
/** How the main canvas fits a page, by the frame's fits and by Fit page alike: the frame's padding, and far enough out
 *  for a page of the large document in the narrowest canvas. */
export const FIT = { padding: 24, minScale: LEAST_ZOOM };
/** How far one "Turn group" turns it: 15 degrees. */
const TURN = Math.PI / 12;

interface CommandsOf {
  scene: Scene<StoatData, StoatLayer>;
  /** Sets the main canvas's view, which Stoat holds. */
  onView: Dispatch<SetStateAction<View>>;
  /** The main canvas's size in CSS pixels, read from layout when called, so a command run straight after a resize
   *  sees the new size. */
  measureCanvas: () => { width: number; height: number };
  /** The world box the main canvas's view is held to, its `viewBounds`: a zoom command stops there too. */
  panLimit: ClampBounds;
  /** The scene's pages, from the frame. Fit page fits the one the view is on. */
  pages: DocPages;
  /** The group "Move group" and "Turn group" write to. */
  group: NodeId;
  /** Where New and Open report what they did, for the status line. */
  report: (status: string) => void;
  /** Told that the scene holds another document: a new one, or a file's. */
  onDocument: () => void;
  /** Drops the guides, which live outside the document, so another document starts with none. */
  clearGuides: () => void;
}

/** Stoat's own commands, each an action registered at the app's root: the menu bar's rows and the toolbars' buttons
 *  name them by id, and neither holds a click handler. One with a glyph is drawn by it on a toolbar. A command reads
 *  its callback afresh each time it runs, so it acts on the pages as they are then. */
export function useCommands({
  scene, onView, measureCanvas, panLimit, pages, group, report, onDocument, clearGuides,
}: CommandsOf): void {
  // What putting another document in the scene's place does, run by New, Open, and Open large document once the load
  // has happened, and by nothing that loads nothing. A load keeps the selected ids the new document has too, and every
  // Stoat document starts from the same ones; each is another node now, so nothing stays selected, and no group stays
  // entered. The guides were placed over the last document.
  const entered = useEnteredGroup(scene);
  const replaced = () => {
    scene.setSelection([]);
    entered.leaveAll();
    clearGuides();
    onDocument();
  };
  // The frame's file hooks are `useCommand` with the usual key bound: Alt+N, Mod+O, and Mod+S. What each command
  // does is still Stoat's: the frame knows nothing of the file's format, or of where it is kept.
  useNewCommand('stoat.new', 'New', () => {
    dropOpens(scene);
    loadFirstDocument(scene);
    report('New document');
    replaced();
  }, { icon: icon('ui:page') });
  useOpenCommand('stoat.open', 'Open', () => void openFromFile(scene).then((opened) => {
    // Overtaken by a document asked for later, which has reported for itself.
    if (!opened) return;
    report(opened.status);
    if (opened.loaded) replaced();
  }), { icon: icon('ui:open') });
  // --8<-- [start:open-large]
  // A document built from a seed rather than read from a file, so the same 50,000 boxes open every time.
  useCommand('stoat.openLarge', 'Open large document', () => {
    dropOpens(scene);
    loadLargeDocument(scene);
    report('Opened 50,000 boxes');
    replaced();
  });
  // --8<-- [end:open-large]
  useSaveCommand('stoat.save', 'Save', () => saveToFile(scene), { icon: icon('ui:save') });
  // The zoom commands zoom about the canvas's center, and stop at the pan limit, as the canvas's own zooms do. The view
  // is Stoat's state, so this write does not pass through the canvas's clamp.
  const zoomBy = (factor: number) => {
    const size = measureCanvas();
    onView((view) => clampView(
      zoomWithin(view, { x: size.width / 2, y: size.height / 2 }, factor, ZOOM_LIMITS), panLimit, size,
    ));
  };
  useCommand('stoat.zoomIn', 'Zoom in', () => zoomBy(1.25), { icon: icon('ui:zoomIn') });
  useCommand('stoat.zoomOut', 'Zoom out', () => zoomBy(1 / 1.25), { icon: icon('ui:zoomOut') });
  // The page the view shows most of, or the last it did, fitted whole to the canvas as it is laid out now, so a fit
  // straight after a resize fits the new size. Going to another page is the frame's. A document with no pages has
  // none to fit, and says so.
  useCommand('stoat.fitPage', 'Fit page', () => {
    const page = pages.shown;
    if (!page) return;
    const size = measureCanvas();
    onView((view) => fitViewToPage(page, size, view, FIT) ?? view);
  }, { icon: icon('ui:fit'), enabled: () => (pages.shown ? true : 'The document has no pages') });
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
    return canMoveDown(scene, group, panLimit) || 'Moving the group further would take it out of view';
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
