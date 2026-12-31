import type { Dispatch, SetStateAction } from 'react';
import { HOME_VIEW, pageAt, pageInView, useEnteredGroup, type PlacedPage, type Scene } from '@weasel-js/core';
import { useCommand } from '@weasel-js/routing/react';
import type { NodeId } from '@weasel-js/routing';
import type { View } from '@weasel-js/geom';
import { downloadExport, useNewCommand, useOpenCommand, useSaveCommand, type DocPages } from '@weasel-js/editor';
import { icon } from '../../icons.gen';
import type { StoatLayer, StoatData } from './model';
import { addChart, canAddChart } from './chart';
import { PAGE_SIZE, loadFirstDocument } from './document';
import { canRecolor, recolor } from './edits';
import { exportBoxes, type StoatFormat } from './exporting';
import { dropOpens, openFromFile, saveToFile } from './file';
import { LEAST_ZOOM, loadLargeDocument } from './large';
import { MOVE_STEP, canMoveDown, reachOfPages } from '../05-tree/reach';
import { zoomWithin } from '../03-view/zoomWithin';

/** How far the main canvas zooms, by its wheel, keys, and pinch and by the zoom commands alike: from 2% to the kit's
 *  own most, 800%. One range, so a command never undoes a zoom the canvas made. */
export const ZOOM_LIMITS = { min: LEAST_ZOOM };
/** How far one "Turn group" turns it: 15 degrees. */
const TURN = Math.PI / 12;

interface CommandsOf {
  scene: Scene<StoatData, StoatLayer>;
  /** The main canvas's view, which Stoat holds. */
  view: View;
  /** Sets that view. */
  onView: Dispatch<SetStateAction<View>>;
  /** The main canvas's size in CSS pixels. */
  canvasSize: { width: number; height: number };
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
  scene, view, onView, canvasSize, pages, group, report, onDocument, clearGuides,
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
  // Export writes the pages through the format registry. The frame's `downloadExport` saves what it wrote and raises
  // one toast listing what the file was written without, or why nothing was written.
  const download = (format: StoatFormat, chosen: readonly PlacedPage[]) => void downloadExport(
    (warn) => exportBoxes(scene, format, chosen, warn),
    { warningsId: 'stoat.export', failure: 'Boxes could not export' },
  );
  // The page in view. With the view off every page, `shown` is still the last one that was.
  const inView = pages.current === null ? null : pages.shown;
  // The page the view is on, hidden or not: the frame's `current` passes over a hidden page, and a refusal names it.
  const viewed = () => inView ?? pageInView(pages.placed, view, canvasSize);
  const hasPageInView = () => {
    if (inView) return true;
    return viewed() ? 'The page is hidden' : 'No page is in view';
  };
  // SVG and PNG hold one page, the one in view; a PDF holds every page, and needs one.
  useCommand('stoat.export.svg', 'Page as SVG', () => {
    if (inView) download('svg', [inView]);
  }, { enabled: hasPageInView });
  useCommand('stoat.export.png', 'Page as PNG', () => {
    if (inView) download('png', [inView]);
  }, { enabled: hasPageInView });
  useCommand('stoat.export.pdf', 'Pages as PDF', () => {
    if (pages.placed.length > 0) download('pdf', pages.placed);
  }, { enabled: () => pages.placed.length > 0 || 'The document has no pages' });
  // --8<-- [start:add-chart-command]
  // The page a chart goes on: from a context menu, the one under the point it opened at, which either canvas's menu
  // passes as `world`; from anywhere else, or off every page, the page the view is on. A hidden one is
  // among them, so the refusal says why.
  const chartPage = (params?: Readonly<Record<string, unknown>>): PlacedPage | null => {
    const world = params?.world as { x: number; y: number } | undefined;
    return (world ? pageAt(pages.placed, world) : null) ?? viewed();
  };
  // A chart in the middle of that page: its root, holding the spec, and the marks under it, in one entry.
  useCommand('stoat.addChart', 'Add chart', (params) => {
    const page = chartPage(params);
    if (page) addChart(scene, page);
  }, {
    enabled: (params) => {
      const page = chartPage(params);
      return page ? canAddChart(scene, page) : 'No page is in view';
    },
  });
  // --8<-- [end:add-chart-command]
  // The zoom commands zoom about the canvas's center. The canvas holds the view to its bounds as it takes it.
  const zoomBy = (factor: number) => onView((view) => (
    zoomWithin(view, { x: canvasSize.width / 2, y: canvasSize.height / 2 }, factor, ZOOM_LIMITS)
  ));
  useCommand('stoat.zoomIn', 'Zoom in', () => zoomBy(1.25), { icon: icon('ui:zoomIn') });
  useCommand('stoat.zoomOut', 'Zoom out', () => zoomBy(1 / 1.25), { icon: icon('ui:zoomOut') });
  // The page the view shows most of, or the last it did, fitted whole. Going to another page is the frame's.
  useCommand('stoat.fitPage', 'Fit page', () => {
    if (pages.shown) pages.goTo(pages.shown.id);
  }, { icon: icon('ui:fit'), enabled: () => pages.shown !== null || 'There are no pages' });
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
