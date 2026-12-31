import type { Dispatch, SetStateAction } from 'react';
import {
  clampView, fitViewToPage, HOME_VIEW, pageInView, useEnteredGroup, type ClampBounds, type PlacedPage, type Scene,
} from '@weasel-js/core';
import { useCommand } from '@weasel-js/routing/react';
import type { NodeId } from '@weasel-js/routing';
import type { View } from '@weasel-js/geom';
import { downloadExport, useNewCommand, useOpenCommand, useSaveCommand, type DocPages } from '@weasel-js/editor';
import { icon } from '../../icons.gen';
import type { StoatLayer, StoatData } from '../36-large/model';
import { PAGE_SIZE, loadFirstDocument } from './document';
import { canRecolor, recolor } from '../36-large/edits';
import { exportBoxes, type StoatFormat } from './exporting';
import { dropOpens, openFromFile, saveToFile } from '../36-large/file';
import { FIT, ZOOM_LIMITS } from '../36-large/commands';
import { loadLargeDocument } from '../36-large/large';
import { MOVE_STEP, canMoveDown, reachOfPages } from '../05-tree/reach';
import { zoomWithin } from '../03-view/zoomWithin';

/** How far one "Turn group" turns it: 15 degrees. */
const TURN = Math.PI / 12;

interface CommandsOf {
  scene: Scene<StoatData, StoatLayer>;
  /** The main canvas's view, which Stoat holds. */
  view: View;
  /** Sets that view. */
  onView: Dispatch<SetStateAction<View>>;
  /** The main canvas's size in CSS pixels, read from layout when called, so a command run straight after a resize
   *  sees the new size. */
  measureCanvas: () => { width: number; height: number };
  /** The world box the main canvas's view is held to, its `viewBounds`: a zoom command stops there too. */
  panLimit: ClampBounds;
  /** The scene's pages, from the frame. Fit page fits the one the view is on. */
  pages: DocPages;
  /** The pages the canvas draws: those not hidden, nor on a hidden layer. An export writes only these. */
  shownPages: readonly PlacedPage[];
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
  scene, view, onView, measureCanvas, panLimit, pages, shownPages, group, report, onDocument, clearGuides,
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
  // A document built from a seed rather than read from a file, so the same 50,000 boxes open every time.
  useCommand('stoat.openLarge', 'Open large document', () => {
    dropOpens(scene);
    loadLargeDocument(scene);
    report('Opened 50,000 boxes');
    replaced();
  });
  useSaveCommand('stoat.save', 'Save', () => saveToFile(scene), { icon: icon('ui:save') });
  // --8<-- [start:download]
  // Export writes the pages through the format registry. The frame's `downloadExport` saves what it wrote and raises
  // one toast listing what the file was written without, or why nothing was written.
  const download = (format: StoatFormat, chosen: readonly PlacedPage[]) => void downloadExport(
    (warn) => exportBoxes(scene, format, chosen, warn),
    { warningsId: 'stoat.export', failure: 'Boxes could not export' },
  );
  // What is written is what the canvas draws: a hidden page, whose paper and contents the canvas leaves out, would
  // export as blank paper, so none is written.
  const isShown = (page: PlacedPage) => shownPages.some((p) => p.id === page.id);
  // The page in view, if the canvas draws it: none while the canvas shows only the pasteboard, where `pages.shown` is
  // still the last one seen.
  const inView = () => (pages.current === null || !pages.shown || !isShown(pages.shown) ? null : pages.shown);
  const viewing = () => {
    if (inView()) return true;
    // The frame's `current` passes over a hidden page, so the page under the view says which refusal this is.
    return pageInView(pages.placed, view, measureCanvas()) ? 'The page is hidden' : 'No page is in view';
  };
  // SVG and PNG hold one page, the one in view; a PDF holds every page that is shown, and needs one.
  useCommand('stoat.export.svg', 'Page as SVG', () => {
    const page = inView();
    if (page) download('svg', [page]);
  }, { enabled: viewing });
  useCommand('stoat.export.png', 'Page as PNG', () => {
    const page = inView();
    if (page) download('png', [page]);
  }, { enabled: viewing });
  useCommand('stoat.export.pdf', 'Pages as PDF', () => {
    if (shownPages.length > 0) download('pdf', shownPages);
  }, {
    enabled: () => {
      if (pages.placed.length === 0) return 'The document has no pages';
      return shownPages.length > 0 || 'Every page is hidden';
    },
  });
  // --8<-- [end:download]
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
