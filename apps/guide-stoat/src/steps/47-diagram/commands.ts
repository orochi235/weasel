import type { Dispatch, SetStateAction } from 'react';
import {
  HOME_VIEW, pageAt, useCommand, zoomAt, type NodeId, type PlacedPage, type Scene, type View,
} from '@weasel-js/core';
import { downloadExport, useNewCommand, useOpenCommand, useSaveCommand, type DocPages } from '@weasel-js/editor';
import { icon } from '../../icons.gen';
import type { StoatLayer, StoatData } from './model';
import { autoLayout } from './autoLayout';
import { addChart, canAddChart } from './chart';
import { loadFirstDocument } from './document';
import { canRecolor, recolor } from './edits';
import { exportBoxes, type StoatFormat } from './exporting';
import { dropOpens, openFromFile, saveToFile } from './file';
import { LEAST_ZOOM, loadLargeDocument } from './large';

/** How far the zoom commands may zoom: 2% to 400%. */
const ZOOM_LIMITS = { min: LEAST_ZOOM, max: 4 };
/** How far one "Turn group" turns it: 15 degrees. */
const TURN = Math.PI / 12;

interface CommandsOf {
  scene: Scene<StoatData, StoatLayer>;
  /** Sets the main canvas's view, which Stoat holds. */
  onView: Dispatch<SetStateAction<View>>;
  /** The main canvas's size in CSS pixels. */
  canvasSize: { width: number; height: number };
  /** The scene's pages, from the frame. Fit page fits the one the view is on. */
  pages: DocPages;
  /** The group "Move group" and "Turn group" write to. */
  group: NodeId;
  /** Where New, Open, and Auto layout report what they did, for the status line: every run of each writes a line. */
  report: (status: string) => void;
  /** Told that the scene holds another document: a new one, or a file's. */
  onDocument: () => void;
}

/** Stoat's own commands, each an action registered at the app's root: the menu bar's rows and the toolbars' buttons
 *  name them by id, and neither holds a click handler. One with a glyph is drawn by it on a toolbar. A command reads
 *  its callback afresh each time it runs, so it acts on the pages as they are then. */
export function useCommands({ scene, onView, canvasSize, pages, group, report, onDocument }: CommandsOf): void {
  // The frame's file hooks are `useCommand` with the usual key bound: Alt+N, Mod+O, and Mod+S. What each command
  // does is still Stoat's: the frame knows nothing of the file's format, or of where it is kept.
  useNewCommand('stoat.new', 'New', () => {
    // A file still being read would replace the new document when it arrived.
    dropOpens(scene);
    loadFirstDocument(scene);
    report('New document');
    onDocument();
  }, { icon: icon('ui:page') });
  useOpenCommand('stoat.open', 'Open', () => void openFromFile(scene).then((opened) => {
    // Another document has been asked for since, and it reports for itself.
    if (!opened) return;
    report(opened.status);
    if (opened.loaded) onDocument();
  }), { icon: icon('ui:open') });
  // A document built from a seed rather than read from a file, so the same 50,000 boxes open every time.
  useCommand('stoat.openLarge', 'Open large document', () => {
    dropOpens(scene);
    loadLargeDocument(scene);
    report('Opened 50,000 boxes');
    onDocument();
  });
  useSaveCommand('stoat.save', 'Save', () => saveToFile(scene), { icon: icon('ui:save') });
  // Export writes the pages through the format registry. The frame's `downloadExport` saves what it wrote and raises
  // one toast listing what the file was written without, or why nothing was written.
  const download = (format: StoatFormat, chosen: readonly PlacedPage[]) => void downloadExport(
    (warn) => exportBoxes(scene, format, chosen, warn),
    { warningsId: 'stoat.export', failure: 'Boxes could not export' },
  );
  // SVG and PNG hold one page, the one in view; a PDF holds every page.
  const shown = () => pages.shown !== null || 'No page is in view';
  useCommand('stoat.export.svg', 'Page as SVG', () => {
    if (pages.shown) download('svg', [pages.shown]);
  }, { enabled: shown });
  useCommand('stoat.export.png', 'Page as PNG', () => {
    if (pages.shown) download('png', [pages.shown]);
  }, { enabled: shown });
  useCommand('stoat.export.pdf', 'Pages as PDF', () => download('pdf', pages.placed));
  // The page a chart goes on: from a context menu, the one under the point it opened at, which either canvas's menu
  // passes as `world`; from anywhere else, or off every page, the page in view.
  const chartPage = (params?: Readonly<Record<string, unknown>>): PlacedPage | null => {
    const world = params?.world as { x: number; y: number } | undefined;
    return (world ? pageAt(pages.placed, world) : null) ?? pages.shown;
  };
  // A chart in the middle of that page: its root, holding the spec, and the marks under it, in one entry. It refuses
  // a page locked or hidden, and the boxes layer so, which exporting a page does not, since it writes nothing.
  useCommand('stoat.addChart', 'Add chart', (params) => {
    const page = chartPage(params);
    if (page) addChart(scene, page);
  }, {
    enabled: (params) => {
      const page = chartPage(params);
      return page ? canAddChart(scene, page) : shown();
    },
  });
  // --8<-- [start:auto-layout-command]
  // The boxes on the page in view, and the connectors between them, placed by the diagram package's layout: every
  // pose it writes is one entry, so one Undo puts every box back. The status line says what each run did: how many
  // boxes it moved, that none needed to, or why it wrote nothing, so no earlier refusal is left standing.
  useCommand('stoat.autoLayout', 'Auto layout', () => {
    if (!pages.shown) return;
    const done = autoLayout(scene, pages.shown);
    if ('refused' in done) report(done.refused);
    else if (done.moved === 0) report('The page is already laid out');
    else report(`Auto layout moved ${done.moved} ${done.moved === 1 ? 'box' : 'boxes'}`);
  }, { enabled: shown });
  // --8<-- [end:auto-layout-command]
  // The zoom commands zoom about the canvas's center.
  const zoomBy = (factor: number) => onView((view) => (
    zoomAt(view, { x: canvasSize.width / 2, y: canvasSize.height / 2 }, factor, ZOOM_LIMITS)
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
  useCommand('stoat.moveGroup', 'Move group', () => poseGroup('Move group', (pose) => ({ y: pose.y + 40 })), { enabled: canPoseGroup });
  useCommand(
    'stoat.turnGroup', 'Turn group',
    () => poseGroup('Turn group', (pose) => ({ rotation: (pose.rotation ?? 0) + TURN })),
    { enabled: canPoseGroup },
  );
}
