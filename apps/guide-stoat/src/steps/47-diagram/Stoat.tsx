import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  HOME_VIEW, SceneCanvas, isPageStructure, pagesBounds, useEnteredGroup, type PasteOmission, type RectPose,
  type SceneCanvasApi, type SceneCanvasIngestion, type SceneCanvasSelectTool,
} from '@weasel-js/core';
import { BETWEEN_GESTURES, createToolOptionValues, defineAction } from '@weasel-js/routing';
import { key } from '@weasel-js/gestures';
import type { View } from '@weasel-js/geom';
import { clampMinSize, useSelection } from '@weasel-js/editing';
import * as presets from '@weasel-js/editing/presets';
import {
  EditorShell, PageStrip, sessionSaveReporter, usePageFit, usePages, usePaperLayer, useSessionPersistence,
} from '@weasel-js/editor';
import { createGridPreset, createSpacingHintsPreset } from '@weasel-js/guides';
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
import { useElementSize, useAction, useDepSource, useYoke } from '@weasel-js/routing/react';
import { icon } from '../../icons.gen';
import { ARRANGE } from '../32-editor/arrange';
import { omissionNote, useStoatClipboard } from './clipboard';
import { CommandDialogs } from '../32-editor/CommandDialogs';
import { FIT, ZOOM_LIMITS, useCommands } from './commands';
import { AvoidRouting } from './diagram';
import { FIRST_GRID, GRID_KEY, ID, PAGE_SIZE, PAPER, SESSION, createStoatScene } from './document';
import { addBox, canAddBox } from './edits';
import { DispatchLog, WatchTrace } from '../15-keys/DispatchLog';
import { registerStoatExports } from './exporting';
import { ICONS } from '../36-large/icons';
import { OVERVIEW, useOverviewFit } from '../36-large/overview';
import { MENUS, TITLES } from './menus';
import { paintAction } from './paint';
import { useShownPages } from '../23-containers/paper';
import { Panels } from './Panels';
import { useStoatPrefs, useShellPrefs } from '../46-chart/prefs';
import { stoatPresetFor } from './preset';
import { useRulers } from '../23-containers/rulers';
import { listedOf } from './SelectionList';
import { listSelectable } from '../36-large/listReach';
import { DOCKS } from '../32-editor/shell';
import { FrameReadout, READOUT_DEBUG } from '../36-large/FrameReadout';
import { SESSION_NODE_LIMIT } from './large';
import { useSideFit } from '../46-chart/sideFit';
import { StencilPalette } from '../36-large/StencilPalette';
import { stoatTheme } from './theme';
import { EditBar, FileBar, HistoryBar, ViewBar, toolbar } from './toolbars';
import { STOAT_TOOLS } from '../32-editor/tools';
import { reportEachPaste } from '../27-clipboard/clipboard';
import './Stoat.css';

/** How far the main canvas's wheel, keys, and pinch zoom: the range the zoom commands keep to. */
const ZOOM = { zoom: ZOOM_LIMITS, touchZoom: ZOOM_LIMITS };
/** How far past the pages the view may pan, in world units. */
const PAN_MARGIN = 200;
/** Where the grid is drawn in a document with no pages: one page's rect at the world origin. */
const NO_PAGES = { x: 0, y: 0, ...PAGE_SIZE };
/** Where the frame keeps the session, and the toast it raises when a save to the browser's storage fails. The toast
 *  stays up until a save lands. */
const SESSION_OPTIONS = {
  ...SESSION,
  onSaved: sessionSaveReporter({
    id: 'stoat.session',
    title: 'Stoat could not keep your work',
    description: "This browser's storage refused the document. Save writes it to a file.",
  }),
};
/** The session for a document too large to keep as it is edited: no save after a change, only the one the frame makes
 *  as the page is hidden or closed, which storage is expected to refuse. Its toast says so. */
const LARGE_SESSION_OPTIONS = {
  ...SESSION,
  debounceMs: Infinity,
  onSaved: sessionSaveReporter({
    id: 'stoat.session',
    title: 'Stoat did not keep this document',
    description: "It is too large for this browser's storage. Save writes it to a file.",
  }),
};
/** A group narrower than this many device pixels is drawn as its box, with nothing in it. */
const COLLAPSE_BELOW_PX = 96;
/** Snapping to the other boxes, lanes, and groups: lines through their edges and centers, and the gaps already
 *  between them. Holding Alt over one measures its distance from the selection. The backdrop, connectors, and the
 *  pages offer nothing. */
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

function StoatEditor() {
  // The scene is made once, from the session when there is one, and this component renders again on each change to
  // it: what `useScene` does with the scene it makes.
  const [scene] = useState(createStoatScene);
  useSyncExternalStore(scene.subscribe, scene.getVersion, scene.getVersion);
  // The frame restores the undo stack saved beside the scene, then saves both a moment after each change, unless the
  // document is too large to keep. The options are read afresh on each render.
  useSessionPersistence(scene, scene.nodes.size <= SESSION_NODE_LIMIT ? SESSION_OPTIONS : LARGE_SESSION_OPTIONS);
  // The grid's spacing is the document's: a line every `spacing` world units.
  const spacing = scene.doc.get<number>(GRID_KEY) ?? FIRST_GRID;
  const setSpacing = (next: number) => scene.batch('Grid', () => scene.doc.set(GRID_KEY, next));
  // The preferences, kept across reloads. Each hook re-renders this component when what it reads changes.
  const prefs = useShellPrefs();
  const [accentEvery] = usePref(prefs, 'grid.accentEvery');
  const [snap] = usePrefGroup(prefs, 'snap');
  const [showRulers] = usePref(prefs, 'rulers.visible');
  const [large] = usePrefGroup(prefs, 'large');
  // The main canvas's view is state Stoat holds, since the frame's pages need to know which page it is on.
  const [view, setView] = useState<View>(HOME_VIEW);
  // The sidebar's width, which the seam beside it sets: a preference, so a reload keeps it. The frame may leave it
  // less, which only what is shown follows. The canvas takes the rest.
  const { body, stage, canvasSize, measureCanvas, stacked, seam } = useSideFit(prefs);
  // The pages where the page run's layout put them, which one the view is on, and the edits a page takes.
  // A document with no pages gets one of Stoat's own size from 'Add page', not the kit's Letter.
  const pages = usePages(scene, view, canvasSize, setView, { ...FIT, firstPage: PAGE_SIZE });
  // The view fits the first page once the canvas is measured, and again each time the scene is handed another
  // document.
  const [documents, setDocuments] = useState(0);
  const shownPages = useShownPages(scene, pages.placed);
  // The first page shown, so a document whose first page is hidden opens on one that is not.
  usePageFit(canvasSize, documents, shownPages[0] ?? pages.placed[0] ?? null, setView, FIT);
  // The paper drawn under the pages that are shown, and the box around them all.
  const paper = usePaperLayer(shownPages, PAPER);
  // Both canvases' layers: the paper, and the scene's own slot, which culls through the visibility index and collapses
  // small groups as the preferences say. The slot's other settings keep their defaults.
  const layers = useMemo(() => ({
    page: { layer: paper, before: 'grid' as const },
    scene: { cull: large.cull, ...(large.collapse ? { lod: { collapseBelowPx: COLLAPSE_BELOW_PX } } : {}) },
  }), [paper, large.cull, large.collapse]);
  // The box is a new object only when its numbers change, so renaming a page does not fit the overview again.
  const { x, y, width, height } = pagesBounds(pages.placed) ?? NO_PAGES;
  const run = useMemo(() => ({ x, y, width, height }), [x, y, width, height]);
  // Where the main view may go: around what the scene draws and the pages, with what the view already shows, so a box
  // off every page can still be reached and a view a command wrote is never pulled back.
  const panLimit = useMemo(() => ({ content: { margin: PAN_MARGIN, include: [run] } }), [run]);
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
  const { rulers, preset: rulersPreset, guides, clearGuides } = useRulers();
  // What each canvas does beyond drawing: every kit behavior, Stoat's own, the spacing hints, snapping to the other
  // boxes where the preferences ask for it, and the grid, drawn across the pages and snapped to, a darker line every
  // `accentEvery`. Both take the document's guides, drawn and snapped to. The main canvas adds its rulers while the
  // preferences show them. Stoat's preset includes the kit's text preset, so each canvas paints the labels and has an
  // editor of its own for them.
  // The box tool reads the "New boxes" colors from `prefs` as each box is drawn.
  const boxes = useMemo(() => stoatPresetFor(prefs), [prefs]);
  const features = useMemo(
    () => [
      presets.draw, boxes, snap.toBoxes ? ALIGNMENT : MEASURE_ONLY,
      createGridPreset({ spacing, accentEvery, bounds: () => run }), guides,
    ],
    [boxes, spacing, accentEvery, snap.toBoxes, run, guides],
  );
  const mainFeatures = useMemo(
    () => [...features, ...(showRulers ? [rulersPreset] : [])],
    [features, rulersPreset, showRulers],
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
    clipboard: reportEachPaste(reportPaste),
  }), [reportPaste]);
  // The scene's own selection, which undo restores. A range walks the list's rows a click on one would select, so
  // none outside the entered group.
  const entered = useEnteredGroup(scene);
  const selection = useSelection({
    scene, mode: 'multiple', order: () => listSelectable(scene, entered.get(), listedOf(scene).map((n) => n.id)),
  });
  // The app owns the current color. Publishing it as a dep lets an action read it by name, fresh on each run.
  const [paintColor, setPaintColor] = useState(FIRST_PAINT);
  useDepSource('stoat.color', () => paintColor);
  useAction(paintAction);
  const [canvas, setCanvas] = useState<SceneCanvasApi | null>(null);
  // Both canvases join one yoke, so they have one active tool between them.
  const yoke = useYoke();
  // The overview shows every page, and fits them again when the pages change. Ten large pages fit far below the 10%
  // a canvas's zoom stops at, so its zoom limits go as far out as the fit did.
  const [overview, setOverview] = useState<SceneCanvasApi | null>(null);
  // Its width is the sidebar's room for it, up to its own: a stacked sidebar in a narrow frame has less. Unmeasured, it
  // takes its own.
  const overviewBox = useRef<HTMLDivElement>(null);
  const overviewRoom = useElementSize(overviewBox).width;
  const overviewSize = useMemo(() => ({
    width: overviewRoom > 0 ? Math.min(OVERVIEW.width, Math.floor(overviewRoom)) : OVERVIEW.width,
    height: OVERVIEW.height,
  }), [overviewRoom]);
  const overviewZoom = useOverviewFit(overview, run, documents, overviewSize);
  // The rest of Stoat's commands: New, Open, Save, and Export, zooming and fitting, recoloring, moving the group, and
  // laying out the page, each an action. New, Open, and Auto layout report what they did to the status line, and a
  // document put in the scene's place counts, so the view goes to its first page, nothing stays selected or entered,
  // and the last one's guides go.
  useCommands({
    scene, view, onView: setView, measureCanvas, pages, group: ID.group, report: setFileStatus,
    onDocument: () => setDocuments((count) => count + 1), clearGuides,
  });
  // The formats the Export commands write that `@weasel-js/export` does not build in, for as long as Stoat is mounted.
  useEffect(() => registerStoatExports(), []);
  // Where each toolbar sits is this person's, so it is a preference: the dock reports a move, and keeps nothing.
  const [layout, setLayout] = usePref(prefs, 'shell.toolbars');
  // The dock redraws a bar only when handed a new bar object, so the bars are built again on every render, as the
  // rows they replace were drawn again on every render.
  const bars: DockBar[] = [
    toolbar('view', (orientation) => <ViewBar orientation={orientation} />),
    toolbar('edit', (orientation) => <EditBar orientation={orientation} color={paintColor} onColor={setPaintColor} />),
    toolbar('history', (orientation) => <HistoryBar orientation={orientation} scene={scene} />),
    toolbar('file', (orientation) => (
      <FileBar orientation={orientation} prefs={prefs} spacing={spacing} onSpacing={setSpacing} />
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
        <div className="stoat-body" ref={body} data-stacked={stacked || undefined}>
          <div className="stoat-main">
            {/* The kit's palette: a button for each tool in the set, from the tools the canvases in scope mount. */}
            <ToolPalette className="stoat-tools" include={STOAT_TOOLS} orientation="horizontal" />
            {/* Box styles to carry onto a page. A click puts one in the middle of this canvas's view. */}
            <StencilPalette canvas={canvas} />
            <div className="stoat-stage" ref={stage}>
              {/* Stoat is the page's canvas, so it takes the keys on mount, and only it has the Arrange keymap. The
                  stage is positioned, and the text editor mounts its overlay there, over the label being edited. */}
              <SceneCanvas
                ref={setCanvas}
                className="stoat-workspace"
                scene={scene}
                selection={selection}
                features={mainFeatures}
                ingestion={ingestion}
                snap={snap.on ? SNAP_ON : SNAP_OFF}
                selectTool={DRAG_OPTIONS}
                view={view}
                onViewChange={setView}
                viewBounds={panLimit}
                viewport={ZOOM}
                layers={layers}
                debug={large.readout ? READOUT_DEBUG : undefined}
                claimKeys
                ambient={ARRANGE}
                yoke={yoke}
                toolOptionValues={toolOptions}
              >
                {/* The open keymap's keys and the last command run with params, which a change in the panel
                    reruns in place, share one dock along the canvas's bottom edge, so neither covers the other.
                    Inside the canvas, the keys belong to its input scope. */}
                <div className="stoat-stage-dock">
                  <KeymapHint className="stoat-keymap" />
                  <LastOperationPanel className="stoat-last-operation" />
                </div>
                {/* Connectors routed around the boxes: one pass for the scene, and this canvas's drags previewed. */}
                <AvoidRouting scene={scene} />
                <WatchTrace />
              </SceneCanvas>
              {/* The rulers' chrome, over the canvas's top and left edges; the canvas's entry takes the drags. */}
              {showRulers && <Rulers rulers={rulers} />}
            </div>
            {/* What the main canvas's last frame painted, while the preferences ask for it. */}
            {large.readout && <FrameReadout canvas={canvas} total={scene.nodes.size} />}
            {/* The frame's page strip: a tab for each page, which goes to it, and a button that adds one. It
                registers the page commands the Page menu and a tab's own menu name. */}
            <PageStrip pages={pages} className="stoat-pages" />
            {/* The active tool's options, under the canvas so the canvas stays put as the bar comes and goes. */}
            <ActiveToolOptionsBar values={toolOptions} />
            <DispatchLog />
            {/* What the last Open or paste reported: outside every toolbar, so no bar folds it away, and always mounted, so
                the live region is there before its words change. One line, cut short with the whole in its title, so a long
                error moves nothing under it. */}
            <output className="stoat-file-status" aria-label="File status" title={fileStatus || undefined}>{fileStatus}</output>
          </div>
          <Panels
            prefs={prefs} seam={seam} scene={scene} selection={selection} pages={pages.placed}
            features={mainFeatures}
            overview={(
              // A second canvas: an input scope of its own, with the scene, selection, history, and active tool
              // shared. Its text editor mounts its overlay in the canvas's containing block, so this box is
              // positioned.
              <div className="stoat-overview" aria-label="Overview" role="group" ref={overviewBox}>
                <SceneCanvas
                  ref={setOverview}
                  className="stoat-workspace"
                  width={overviewSize.width}
                  height={overviewSize.height}
                  scene={scene}
                  selection={selection}
                  features={features}
                  ingestion={ingestion}
                  snap={snap.on ? SNAP_ON : SNAP_OFF}
                  selectTool={DRAG_OPTIONS}
                  viewport={overviewZoom}
                  layers={layers}
                  yoke={yoke}
                  toolOptionValues={toolOptions}
                >
                  {/* The scene's routing pass, shared with the main canvas, and the overview's own drag preview. */}
                  <AvoidRouting scene={scene} />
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
