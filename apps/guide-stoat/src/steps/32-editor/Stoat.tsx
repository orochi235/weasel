import { useCallback, useMemo, useState, useSyncExternalStore } from 'react';
import {
  BETWEEN_GESTURES, HOME_VIEW, SceneCanvas, createToolOptionValues, defineAction, isPageStructure,
  key, pagesBounds, useAction, useDepSource, useYoke,
  type PasteOmission, type RectPose, type SceneCanvasApi, type SceneCanvasIngestion,
  type SceneCanvasSelectTool, type View,
} from '@weasel-js/core';
import { clampMinSize, useSelection } from '@weasel-js/editing';
import * as presets from '@weasel-js/editing/presets';
import {
  EditorShell, PageStrip, sessionSaveReporter, usePageFit, usePages, usePaperLayer, useSessionPersistence,
} from '@weasel-js/editor';
import { createGridPreset, createSpacingHintsPreset } from '@weasel-js/guides';
import type { IconTable } from '@weasel-js/icons';
import { IconRegistryProvider } from '@weasel-js/icons/react';
import { usePref, usePrefGroup } from '@weasel-js/prefs/react';
import { ThemeProvider } from '@weasel-js/theme/react';
import { Button } from '@weasel-js/ui/components/Button';
import { KeymapHint } from '@weasel-js/ui/components/KeymapHint';
import { ToastRegion } from '@weasel-js/ui/components/Toast';
import { ToolbarDock, type DockBar } from '@weasel-js/ui/components/ToolbarDock';
import { ActiveToolOptionsBar } from '@weasel-js/ui/components/ToolOptionsBar';
import { ToolPalette } from '@weasel-js/ui/components/ToolPalette';
import { LastOperationPanel } from '@weasel-js/ui-canvas/components/LastOperationPanel';
import { Rulers } from '@weasel-js/ui-canvas/components/Rulers';
import { kitIcons } from '@weasel-js/ui-canvas/kit-icons';
import { icon } from '../../icons.gen';
import { icons as stoatIcons } from '../../icons.table';
import { ARRANGE } from './arrange';
import { omissionNote, useStoatClipboard } from '../28-menus/clipboard';
import { CommandDialogs } from './CommandDialogs';
import { VIEWPORT, useCommands } from './commands';
import { FIRST_GRID, GRID_KEY, ID, PAGE_SIZE, SESSION, createStoatScene } from './document';
import { addBox, canAddBox } from '../27-clipboard/edits';
import { DispatchLog, WatchTrace } from '../15-keys/DispatchLog';
import { MENUS, TITLES } from './menus';
import { paintAction } from '../27-clipboard/paint';
import { useShownPages } from '../23-containers/paper';
import { Panels } from './Panels';
import { useStoatPrefs, useShellPrefs } from './prefs';
import { stoatPreset } from './preset';
import { useRulers } from '../23-containers/rulers';
import { listedOf } from '../27-clipboard/SelectionList';
import { DOCKS } from './shell';
import { StencilPalette } from './StencilPalette';
import { stoatTheme } from '../31-themes/theme';
import { EditBar, FileBar, HistoryBar, ViewBar, toolbar } from './toolbars';
import { STOAT_TOOLS } from './tools';
import { CANVAS } from '../03-view/page';
import { useOverviewFit } from '../23-containers/overview';
import './Stoat.css';

/** The overview's size in CSS pixels: a second canvas on the same scene, showing every page. */
const OVERVIEW = { width: 240, height: 130 };
/** How far past the pages the view may pan, in world units. */
const PAN_MARGIN = 200;
/** Where the grid is drawn in a document with no pages: one page's rect at the world origin. */
const NO_PAGES = { x: 0, y: 0, ...PAGE_SIZE };
/** The paper's color. It is the document's, as a box's fill is, so no theme changes it. */
const PAPER = '#ffffff';
/** Every glyph a control here may name: the kit's tables, then Stoat's own. A constant, since the registry is rebuilt
 *  when it is handed a new list. */
const ICONS: readonly IconTable[] = [...kitIcons, stoatIcons];
// --8<-- [start:session-options]
/** Where the frame keeps the session, and the toast it raises when a save to the browser's storage fails. The toast
 *  stays up until a save lands. */
const SESSION_OPTIONS = {
  ...SESSION,
  onSaved: sessionSaveReporter({
    id: 'stoat.session',
    title: 'Boxes could not keep your work',
    description: "This browser's storage refused the document. Save writes it to a file.",
  }),
};
// --8<-- [end:session-options]
/** Snapping to the other boxes, lanes, and groups: lines through their edges and centers, and the gaps already
 *  between them. Holding Alt over one measures its distance from the selection. The backdrop, links, and the pages
 *  offer nothing. */
const spacingHints = (snaps: boolean) => createSpacingHintsPreset({
  align: snaps,
  spacing: snaps,
  filter: (node) => {
    const role = (node.data as { role?: string } | undefined)?.role;
    return role === 'box' || role === 'lane' || (node.kind === 'group' && !isPageStructure(node));
  },
});
/** The preset with "To other boxes" ticked, and unticked: unticked, it offers no snap, and holding Alt still
 *  measures. */
const ALIGNMENT = spacingHints(true);
const MEASURE_ONLY = spacingHints(false);
/** The snap settings with snapping on and off. Off, no source answers, as though Ctrl were held. */
const SNAP_ON = { enabled: true };
const SNAP_OFF = { enabled: false };
/** The kit's resize holds a box to at least 60 by 40: a behavior folded into every frame of the drag. */
const DRAG_OPTIONS: SceneCanvasSelectTool<RectPose> = {
  resize: { behaviors: [clampMinSize({ minWidth: 60, minHeight: 40 })] },
};

/** The color Paint starts with: a pale yellow no box opens in. */
const FIRST_PAINT = '#ffeda0';

// --8<-- [start:themed-stoat]
/** The registry of glyphs, where every component looks its own up by name: the kit's and Stoat's. The frame mounts
 *  the kit's other providers and none for glyphs, so this one is mounted by itself, above everything. */
export function Stoat() {
  return <IconRegistryProvider icons={ICONS}><ThemedStoat /></IconRegistryProvider>;
}

/** Stoat under its theme, in the editor frame. The theme's element is the app's own, the one the stylesheet lays out
 *  as `.stoat`, and the frame draws no element, so the menu bar, the app, and the frame's dialogs are laid out and
 *  themed by it. The store is opened here, above the frame, because the theme reads two of its leaves. */
function ThemedStoat() {
  const prefs = useStoatPrefs();
  const [mode] = usePref(prefs, 'appearance.mode');
  const [density] = usePref(prefs, 'appearance.density');
  // A reset cannot be undone, so its button is graded. The frame's dialog takes it as a footer.
  const reset = <Button variant="ghost" grade="danger" onClick={() => prefs.reset()}>Reset preferences</Button>;
  // A mode of `auto` is the system's scheme, which the provider follows as it changes.
  return (
    <ThemeProvider theme={stoatTheme} selection={{ mode, density }} className="stoat">
      {/* The frame: the kit's providers, the app's command keys, the menu bar, the preferences command and its dialog, the
          shortcut sheet, and the menu host. Stoat has context menus of its own, so it turns the frame's off. */}
      <EditorShell
        prefs={prefs}
        prefsDialog={{ layout: 'list', filterable: true, footer: reset }}
        preferences={{ icon: icon('ui:settings') }}
        menus={MENUS}
        menuTitles={TITLES}
        menuBarClassName="stoat-menubar"
        contextMenus={false}
      >
        <StoatEditor />
      </EditorShell>
    </ThemeProvider>
  );
}
// --8<-- [end:themed-stoat]

function StoatEditor() {
  // The scene is made once, from the session when there is one, and this component renders again on each change to
  // it: what `useScene` does with the scene it makes.
  const [scene] = useState(createStoatScene);
  useSyncExternalStore(scene.subscribe, scene.getVersion, scene.getVersion);
  // The frame restores the undo stack saved beside the scene, then saves both a moment after each change.
  useSessionPersistence(scene, SESSION_OPTIONS);
  // The grid's spacing is the document's: a line every `spacing` world units.
  const spacing = scene.doc.get<number>(GRID_KEY) ?? FIRST_GRID;
  const setSpacing = (next: number) => scene.batch('Grid', () => scene.doc.set(GRID_KEY, next));
  // The preferences, kept across reloads. Each hook re-renders this component when what it reads changes.
  const prefs = useShellPrefs();
  const [accentEvery] = usePref(prefs, 'grid.accentEvery');
  const [snap] = usePrefGroup(prefs, 'snap');
  const [showRulers] = usePref(prefs, 'rulers.visible');
  // --8<-- [start:page-view]
  // The main canvas's view is state Stoat holds, since the frame's pages need to know which page it is on.
  const [view, setView] = useState<View>(HOME_VIEW);
  // The pages where the page run's layout put them, which one the view is on, and the edits a page takes.
  const pages = usePages(scene, view, CANVAS, setView);
  // The view fits the first page when Stoat mounts, and again each time the scene is handed another document.
  const [documents, setDocuments] = useState(0);
  usePageFit(CANVAS, documents, pages.placed[0] ?? null, setView);
  // The paper drawn under the pages that are shown, and the box around them all.
  const shownPages = useShownPages(scene, pages.placed);
  const paper = usePaperLayer(shownPages, PAPER);
  // The box is a new object only when its numbers change, so renaming a page does not fit the overview again.
  const { x, y, width, height } = pagesBounds(pages.placed) ?? NO_PAGES;
  const run = useMemo(() => ({ x, y, width, height }), [x, y, width, height]);
  const panLimit = useMemo(() => ({
    x: run.x - PAN_MARGIN, y: run.y - PAN_MARGIN, width: run.width + 2 * PAN_MARGIN, height: run.height + 2 * PAN_MARGIN,
  }), [run]);
  // --8<-- [end:page-view]
  // --8<-- [start:add-box-action]
  // Stoat's own action: declared once for this scene, refusing with a reason.
  const addBoxAction = useMemo(() => defineAction({
    id: 'stoat.addBox',
    label: 'Add box',
    icon: icon('ui:add'),
    // B adds a box, between gestures only, so a key pressed mid-drag cannot change what the drag is moving.
    defaultBinding: [{ spec: { ...key('B'), phase: BETWEEN_GESTURES }, opts: { id: 'stoat.addBox.key' } }],
    invoker: { timing: 'immediate', run: () => addBox(scene) },
    enabled: () => canAddBox(scene),
  }), [scene]);
  // Registered at the root. The frame runs its key ahead of every canvas, except where a keymap open on the canvas
  // holding the keys binds it: B inside the Arrange keymap is Align Bottom.
  useAction(addBoxAction);
  // --8<-- [end:add-box-action]
  // What each canvas does beyond drawing: every kit behavior, Stoat's own, the spacing hints, snapping to the other
  // boxes where the preferences ask for it, and the grid, drawn across the pages and snapped to, a darker line every
  // `accentEvery`. The main canvas adds its rulers while the preferences show them. Stoat's preset includes the kit's
  // text preset, so each canvas paints the labels and has an editor of its own for them.
  const features = useMemo(
    () => [
      presets.draw, stoatPreset, snap.toBoxes ? ALIGNMENT : MEASURE_ONLY,
      createGridPreset({ spacing, accentEvery, bounds: () => run }),
    ],
    [spacing, accentEvery, snap.toBoxes, run],
  );
  const { rulers, preset: rulersPreset, guides } = useRulers();
  // The guides stay, drawn and snapped to, while the rulers are hidden.
  const mainFeatures = useMemo(
    () => [...features, guides, ...(showRulers ? [rulersPreset] : [])],
    [features, guides, rulersPreset, showRulers],
  );
  // Where the tools' options are kept: one store both canvases tune their actions from and the options bar writes.
  const [toolOptions] = useState(createToolOptionValues);
  const [fileStatus, setFileStatus] = useState('');
  // What a paste left out goes to the status line, whichever way the paste came in. One that left out nothing
  // clears the line.
  const reportPaste = useCallback((omitted: PasteOmission[]) => setFileStatus(omissionNote(omitted)), []);
  // Stoat's clipboard, published above both canvases for Cut, Copy, and Paste to read by name.
  useStoatClipboard(scene, reportPaste);
  // Each canvas's share of what arrives. A paste from the system clipboard reports what it left out here.
  const ingestion = useMemo<SceneCanvasIngestion>(() => ({
    clipboard: { onPaste: (_ids, omitted) => reportPaste(omitted), onOmitted: reportPaste },
  }), [reportPaste]);
  // The scene's own selection, which undo restores. A range walks the list's rows.
  const selection = useSelection({ scene, mode: 'multiple', order: () => listedOf(scene).map((n) => n.id) });
  // The app owns the current color. Publishing it as a dep lets an action read it by name, fresh on each run.
  const [paintColor, setPaintColor] = useState(FIRST_PAINT);
  useDepSource('stoat.color', () => paintColor);
  useAction(paintAction);
  const [canvas, setCanvas] = useState<SceneCanvasApi | null>(null);
  // Both canvases join one yoke, so they have one active tool between them.
  const yoke = useYoke();
  // The overview shows every page, and fits them again when the pages change, as far out as that takes.
  const [overview, setOverview] = useState<SceneCanvasApi | null>(null);
  const overviewViewport = useOverviewFit(overview, run, OVERVIEW);
  // The rest of Stoat's commands: New, Open, and Save, zooming and fitting, recoloring, and moving the group, each an
  // action. New and Open report what they did to the status line, and a document put in the scene's place counts,
  // so the view goes to its first page.
  useCommands({
    scene, onView: setView, pages, group: ID.group, report: setFileStatus,
    onDocument: () => setDocuments((count) => count + 1),
  });
  // Where each toolbar sits is this person's, so it is a preference: the dock reports a move, and keeps nothing.
  const [layout, setLayout] = usePref(prefs, 'shell.toolbars');
  // The dock redraws a bar only when handed a new bar object, so the bars are built again on every render, as the
  // rows they replace were drawn again on every render.
  const bars: DockBar[] = [
    toolbar('view', (orientation) => <ViewBar orientation={orientation} />),
    toolbar('edit', (orientation) => <EditBar orientation={orientation} color={paintColor} onColor={setPaintColor} />),
    toolbar('history', (orientation) => <HistoryBar orientation={orientation} scene={scene} />),
    toolbar('file', (orientation) => (
      <FileBar orientation={orientation} prefs={prefs} spacing={spacing} onSpacing={setSpacing} status={fileStatus} />
    )),
  ];
  return (
    <>
      {/* The command palette, opened by an action a row can name, and the tools the frame's shortcut sheet lists. */}
      <CommandDialogs />
      {/* The kit's toasts, mounted once. A key that reaches only actions that refuse raises one saying why. */}
      <ToastRegion />
      {/* The toolbars, in docks along the top and the foot of the workspace, which is everything inside. */}
      <ToolbarDock className="stoat-dock" docks={DOCKS} bars={bars} layout={layout} onLayoutChange={setLayout} movable>
        <div className="stoat-body">
          <div className="stoat-main">
            {/* The kit's palette: a button for each tool in the set, from the tools the canvases in scope mount. */}
            <ToolPalette include={STOAT_TOOLS} orientation="horizontal" />
            {/* Box styles to carry onto a page. A click puts one in the middle of this canvas's view. */}
            <StencilPalette canvas={canvas} />
            <div className="stoat-stage">
              {/* Stoat is the page's canvas, so it takes the keys on mount, and only it has the Arrange keymap. The
                  stage is positioned, and the text editor mounts its overlay there, over the label being edited. */}
              <SceneCanvas
                ref={setCanvas}
                className="stoat-workspace"
                width={CANVAS.width}
                height={CANVAS.height}
                scene={scene}
                selection={selection}
                features={mainFeatures}
                ingestion={ingestion}
                snap={snap.on ? SNAP_ON : SNAP_OFF}
                selectTool={DRAG_OPTIONS}
                view={view}
                onViewChange={setView}
                viewBounds={panLimit}
                viewport={VIEWPORT}
                layers={{ page: { layer: paper, before: 'grid' } }}
                claimKeys
                ambient={ARRANGE}
                yoke={yoke}
                toolOptionValues={toolOptions}
              >
                {/* Along the canvas's bottom edge, side by side where there is room and stacked where there is not: the kit's
                    list of the open keymap's keys, and the last command run with params, which a change here reruns in place. */}
                <div className="stoat-canvas-foot">
                  <KeymapHint className="stoat-keymap" />
                  <LastOperationPanel className="stoat-last-operation" />
                </div>
                {/* Each canvas's dispatches are recorded from mount, for the log under the canvas. */}
                <WatchTrace />
              </SceneCanvas>
              {/* The rulers' chrome, over the canvas's top and left edges; the canvas's entry takes the drags. */}
              {showRulers && <Rulers rulers={rulers} />}
            </div>
            {/* --8<-- [start:page-strip] */}
            {/* The frame's page strip: a tab for each page, which goes to it, and a button that adds one. It
                registers the page commands the Page menu and a tab's own menu name. */}
            <PageStrip pages={pages} className="stoat-pages" />
            {/* --8<-- [end:page-strip] */}
            {/* The active tool's options, under the canvas so the canvas stays put as the bar comes and goes. */}
            <ActiveToolOptionsBar values={toolOptions} />
            <DispatchLog />
          </div>
          <Panels
            prefs={prefs} scene={scene} selection={selection} pages={pages.placed} features={mainFeatures}
            overview={(
              // A second canvas: an input scope of its own, with the scene, selection, history, and active tool
              // shared. Its text editor mounts its overlay in the canvas's containing block, so this box is
              // positioned.
              <div className="stoat-overview" aria-label="Overview" role="group">
                <SceneCanvas
                  ref={setOverview}
                  viewport={overviewViewport}
                  className="stoat-workspace"
                  width={OVERVIEW.width}
                  height={OVERVIEW.height}
                  scene={scene}
                  selection={selection}
                  features={features}
                  ingestion={ingestion}
                  snap={snap.on ? SNAP_ON : SNAP_OFF}
                  selectTool={DRAG_OPTIONS}
                  layers={{ page: { layer: paper, before: 'grid' } }}
                  yoke={yoke}
                  toolOptionValues={toolOptions}
                >
                  <WatchTrace />
                </SceneCanvas>
              </div>
            )}
          />
        </div>
      </ToolbarDock>
    </>
  );
}
