import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  SceneCanvas, WeaselProvider, createPagesLayer, defaultCommitAdapter, isPageStructure, pagesBounds, usePlacedPages,
  useScene, type PasteOmission, type RectPose, type SceneCanvasApi, type SceneCanvasIngestion,
  type SceneCanvasSelectTool, type SceneNode,
} from '@weasel-js/core';
import { BETWEEN_GESTURES, createToolOptionValues, defineAction } from '@weasel-js/routing';
import { key } from '@weasel-js/gestures';
import { clampMinSize, useSelection } from '@weasel-js/editing';
import * as presets from '@weasel-js/editing/presets';
import { createGridPreset, createSpacingHintsPreset } from '@weasel-js/guides';
import { usePref, usePrefGroup } from '@weasel-js/prefs/react';
import { useElementSize, useAction, useDepSource, useYoke } from '@weasel-js/routing/react';
import { KeymapHint } from '@weasel-js/ui/components/KeymapHint';
import { ContextMenuHost } from '@weasel-js/ui/components/Menu';
import { ToastRegion } from '@weasel-js/ui/components/Toast';
import { ToolbarDock, type DockBar } from '@weasel-js/ui/components/ToolbarDock';
import { ActiveToolOptionsBar } from '@weasel-js/ui/components/ToolOptionsBar';
import { ToolPalette } from '@weasel-js/ui/components/ToolPalette';
import { LastOperationPanel } from '@weasel-js/ui-canvas/components/LastOperationPanel';
import { Rulers } from '@weasel-js/ui-canvas/components/Rulers';
import { kitIcons } from '@weasel-js/ui-canvas/kit-icons';
import { ARRANGE } from '../28-menus/arrange';
import { StoatMenuBar } from './StoatMenuBar';
import { useShownPages } from '../23-containers/paper';
import { omissionNote, useStoatClipboard } from '../28-menus/clipboard';
import { CommandDialogs } from './CommandDialogs';
import { VIEWPORT, useCommands } from '../27-clipboard/commands';
import { FIRST_GRID, GRID_KEY, ID, PAGE_SIZE, STOAT_SCENE } from '../27-clipboard/document';
import { addBox, canAddBox } from '../27-clipboard/edits';
import { DispatchLog, WatchTrace } from '../15-keys/DispatchLog';
import { icon } from '../../icons.gen';
import { PageCaption } from './PageCaption';
import { useOpeningFit } from '../25-followers/pages';
import { useOverviewFit } from '../23-containers/overviewFit';
import { paintAction } from '../27-clipboard/paint';
import { Panels } from './Panels';
import { Preferences } from './Preferences';
import { useSideWidth, useStoatPrefs } from './prefs';
import { stoatPresetFor } from './preset';
import { useRulers } from '../23-containers/rulers';
import { listedOf } from './SelectionList';
import { DOCKS, OVERVIEW } from './shell';
import { useSideFit } from './sideFit';
import { StencilPalette } from './StencilPalette';
import { EditBar, FileBar, HistoryBar, ViewBar, toolbar } from './toolbars';
import { STOAT_TOOLS } from '../21-surfaces/tools';
import { reportEachPaste } from '../27-clipboard/clipboard';
import './Stoat.css';

/** How far past the content the view may pan, in screen pixels, so the same at every zoom. */
const PAN_MARGIN = 200;
/** Where the grid is drawn in a document with no pages: one page's rect at the world origin. */
const NO_PAGES = { x: 0, y: 0, ...PAGE_SIZE };
/** The paper's color. */
const PAPER = '#ffffff';
/** What snapping and measuring take as the other boxes: boxes, lanes, and groups. The backdrop, links, and the pages
 *  offer nothing. */
const BOXES = (node: SceneNode<unknown, string, unknown>): boolean => {
  const role = (node.data as { role?: string } | undefined)?.role;
  return role === 'box' || role === 'lane' || (node.kind === 'group' && !isPageStructure(node));
};
/** Snapping to the other boxes: lines through their edges and centers, and the gaps already between them. The
 *  "To other boxes" preference turns it off. */
const ALIGNMENT = createSpacingHintsPreset({ align: true, filter: BOXES, readout: false });
/** Holding Alt over a box measures its distance from the selection: no snapping, so it stays whatever the
 *  preferences say about snapping. */
const MEASURE = createSpacingHintsPreset({ id: 'stoat.measure', spacing: false, filter: BOXES });
/** The snap settings with snapping on and off. Off, no source answers, as though Ctrl were held. */
const SNAP_ON = { enabled: true };
const SNAP_OFF = { enabled: false };
/** The kit's resize holds a box to at least 60 by 40: a behavior folded into every frame of the drag. */
const DRAG_OPTIONS: SceneCanvasSelectTool<RectPose> = {
  resize: { behaviors: [clampMinSize({ minWidth: 60, minHeight: 40 })] },
};

/** The color Paint starts with: a pale yellow no box opens in. */
const FIRST_PAINT = '#ffeda0';

/** A provider above the app, so the buttons outside the canvas reach the actions the canvas registers. It also
 *  mounts the registry of the kit's glyphs, where the kit's components look theirs up by name. */
export function Stoat() {
  return <WeaselProvider icons={kitIcons}><StoatEditor /></WeaselProvider>;
}

function StoatEditor() {
  // The scene is made once, pages and all, and this component renders again on each change to it.
  const scene = useScene(STOAT_SCENE);
  // A restored entry's ops that wrote no scene state, such as a selection change, apply through this adapter.
  useEffect(() => {
    const adapter = defaultCommitAdapter(scene);
    scene.setHistoryAdapter(() => adapter);
    return () => scene.setHistoryAdapter(null);
  }, [scene]);
  // The grid's spacing is the document's: a line every `spacing` world units.
  const spacing = scene.doc.get<number>(GRID_KEY) ?? FIRST_GRID;
  const setSpacing = (next: number) => scene.batch('Grid', () => scene.doc.set(GRID_KEY, next));
  // The preferences, kept across reloads. Each hook re-renders this component when what it reads changes.
  const prefs = useStoatPrefs();
  const [accentEvery] = usePref(prefs, 'grid.accentEvery');
  const [snap] = usePrefGroup(prefs, 'snap');
  const [showRulers] = usePref(prefs, 'rulers.visible');
  // The pages where the page run's layout put them, the shown ones, which get paper and a caption, and the box
  // around them all.
  const pages = usePlacedPages(scene);
  const shownPages = useShownPages(scene, pages);
  const paper = useMemo(() => createPagesLayer(shownPages, { fill: PAPER }), [shownPages]);
  // The box is a new object only when its numbers change, so renaming a page does not fit the overview again.
  const { x, y, width, height } = pagesBounds(pages) ?? NO_PAGES;
  const run = useMemo(() => ({ x, y, width, height }), [x, y, width, height]);
  // Where the main view may pan: the scene's drawn content, a gesture in flight, and the page run, so a box put on the
  // pasteboard can always be reached and an empty page still counts.
  const panLimit = useMemo(() => ({ content: { margin: PAN_MARGIN, include: [run] } }), [run]);
  const { rulers, preset: rulersPreset, guides, clearGuides } = useRulers();
  // What each canvas does beyond drawing: every kit behavior, Stoat's own, the Alt-hover measure, alignment where the
  // preferences ask for it, the grid, drawn across the pages and snapped to, a darker line every `accentEvery`, and the
  // guides, drawn and snapped to in both canvases whether or not the rulers show. The main canvas adds its rulers while
  // the preferences show them. Stoat's preset includes the kit's text preset, so each canvas paints the labels and has
  // an editor of its own for them.
  // The box tool reads the "New boxes" colors from `prefs` as each box is drawn.
  const boxes = useMemo(() => stoatPresetFor(prefs), [prefs]);
  const features = useMemo(
    () => [
      presets.draw, boxes, MEASURE, ...(snap.toBoxes ? [ALIGNMENT] : []),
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
  // The scene's own selection, which undo restores. A range walks the list's rows.
  const selection = useSelection({ scene, mode: 'multiple', order: () => listedOf(scene).map((n) => n.id) });
  // Stoat's own action: declared once, registered for this component's lifetime, refusing with a reason.
  const addBoxAction = useMemo(() => defineAction({
    id: 'stoat.addBox',
    label: 'Add box',
    icon: icon('ui:add'),
    // B adds a box, between gestures only, so a key pressed mid-drag cannot change what the drag is moving.
    defaultBinding: [{ spec: { ...key('B'), phase: BETWEEN_GESTURES }, opts: { id: 'stoat.addBox.key' } }],
    invoker: { timing: 'immediate', run: () => addBox(scene) },
    enabled: () => canAddBox(scene),
  }), [scene]);
  useAction(addBoxAction);
  // The app owns the current color. Publishing it as a dep lets an action read it by name, fresh on each run.
  const [paintColor, setPaintColor] = useState(FIRST_PAINT);
  useDepSource('stoat.color', () => paintColor);
  useAction(paintAction);
  const [canvas, setCanvas] = useState<SceneCanvasApi | null>(null);
  // Both canvases join one yoke, so they have one active tool between them.
  const yoke = useYoke();
  // The sidebar's width, which the seam beside it sets: a preference, so a reload keeps it. The frame may leave it
  // less, which only what is shown follows.
  const { body, stacked, settled, seam } = useSideFit(useSideWidth(prefs));
  // The first shown page is the one it opens on.
  useOpeningFit(canvas, shownPages, settled);
  // The rest of Stoat's commands: saving and opening, zooming, fitting and turning the shown pages, adding one,
  // recoloring, and moving the group, each an action. Open reports what it did to the status line, and a document it
  // loads starts with no guides, as Chapter 19 has it.
  useCommands({ scene, canvas, pages: shownPages, group: ID.group, report: setFileStatus, clearGuides });
  // The overview shows every page, and fits them again when the pages change, however far out that takes it.
  const [overview, setOverview] = useState<SceneCanvasApi | null>(null);
  // It is as wide as its box in the sidebar allows, up to its own width: in a frame narrow enough to stack the panels,
  // the sidebar can be narrower than the overview, and the canvas and its fit follow it.
  const overviewBox = useRef<HTMLDivElement>(null);
  const boxWidth = useElementSize(overviewBox).width;
  const overviewSize = useMemo(
    () => ({ width: boxWidth > 0 ? Math.min(OVERVIEW.width, boxWidth) : OVERVIEW.width, height: OVERVIEW.height }),
    [boxWidth],
  );
  const overviewViewport = useOverviewFit(overview, run, overviewSize);
  // --8<-- [start:toolbars]
  // Where each toolbar sits is this person's, so it is a preference: the dock reports a move, and keeps nothing.
  const [layout, setLayout] = usePref(prefs, 'shell.toolbars');
  // The dock redraws a bar only when handed a new bar object, so the bars are built again on every render, as the
  // rows they replace were drawn again on every render.
  const bars: DockBar[] = [
    toolbar('view', (orientation) => <ViewBar orientation={orientation} />),
    toolbar('edit', (orientation) => <EditBar orientation={orientation} color={paintColor} onColor={setPaintColor} />),
    toolbar('history', (orientation) => <HistoryBar orientation={orientation} scene={scene} />),
    toolbar('file', (orientation) => (
      <FileBar orientation={orientation} spacing={spacing} onSpacing={setSpacing} />
    )),
  ];
  // --8<-- [end:toolbars]
  return (
    <div className="stoat">
      {/* The command palette and the shortcut sheet, each opened by an action a row can name. */}
      <CommandDialogs />
      {/* File, Edit, Arrange, View, and Help, drawn from one schema. It stays above the dock, where nobody can
          move it: a menu bar is looked for along the top. */}
      <StoatMenuBar prefs={prefs} />
      {/* Draws whichever menu the host has open, wherever on the page it was asked for. */}
      <ContextMenuHost />
      {/* The preferences dialog, opened by a command that the File menu and the toolbar name. */}
      <Preferences prefs={prefs} />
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
            <div className="stoat-stage">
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
                viewBounds={panLimit}
                viewport={VIEWPORT}
                layers={{ page: { layer: paper, before: 'grid' } }}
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
                {/* Each canvas has one, so the log misses nothing either heard. */}
                <WatchTrace />
              </SceneCanvas>
              {shownPages.map((page) => <PageCaption key={page.id} canvas={canvas} page={page} />)}
              {/* The rulers' chrome, over the canvas's top and left edges and the captions there; the
                  canvas's entry takes the drags. */}
              {showRulers && <Rulers rulers={rulers} />}
            </div>
            {/* The active tool's options, under the canvas so the canvas stays put as the bar comes and goes. */}
            <ActiveToolOptionsBar values={toolOptions} />
            <DispatchLog />
            {/* What the last Open or paste reported: always in view, announced as it changes, and last in the column on
                a line of its own, so its changing words move nothing. */}
            <output className="stoat-file-status" aria-label="File status">{fileStatus}</output>
          </div>
          <Panels
            prefs={prefs} seam={seam} scene={scene} selection={selection} pages={pages}
            features={mainFeatures}
            overview={(
              // A second canvas: an input scope of its own, with the scene, selection, history, and active tool
              // shared. Its text editor mounts its overlay in the canvas's containing block, so this box is
              // positioned.
              <div ref={overviewBox} className="stoat-overview" aria-label="Overview" role="group">
                <SceneCanvas
                  ref={setOverview}
                  className="stoat-workspace"
                  width={overviewSize.width}
                  height={overviewSize.height}
                  viewport={overviewViewport}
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
    </div>
  );
}
