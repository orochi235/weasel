import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  SceneCanvas, WeaselProvider, createPagesLayer, defaultCommitAdapter, isPageStructure, pagesBounds, usePlacedPages,
  useScene, type PasteOmission, type RectPose, type SceneCanvasApi, type SceneCanvasIngestion,
  type SceneCanvasSelectTool,
} from '@weasel-js/core';
import { BETWEEN_GESTURES, createToolOptionValues, defineAction } from '@weasel-js/routing';
import { key } from '@weasel-js/gestures';
import { useElementSize, useAction, useDepSource, useYoke } from '@weasel-js/routing/react';
import { clampMinSize, useSelection } from '@weasel-js/editing';
import * as presets from '@weasel-js/editing/presets';
import { createGridPreset, createSpacingHintsPreset } from '@weasel-js/guides';
import { usePref, usePrefGroup } from '@weasel-js/prefs/react';
import { Bar } from '@weasel-js/ui/components/Bar';
import { ColorField } from '@weasel-js/ui/components/ColorField';
import { Field } from '@weasel-js/ui/components/Field';
import { KeymapHint } from '@weasel-js/ui/components/KeymapHint';
import { ContextMenuHost } from '@weasel-js/ui/components/Menu';
import { ResizeHandle } from '@weasel-js/ui/components/ResizeHandle';
import { Sidebar } from '@weasel-js/ui/components/Sidebar';
import { SidebarPanel } from '@weasel-js/ui/components/SidebarPanel';
import { ActiveToolOptionsBar } from '@weasel-js/ui/components/ToolOptionsBar';
import { ToolPalette } from '@weasel-js/ui/components/ToolPalette';
import { LastOperationPanel } from '@weasel-js/ui-canvas/components/LastOperationPanel';
import { SelectionPanel } from '@weasel-js/ui-canvas/components/inspector/SelectionPanel';
import { Rulers } from '@weasel-js/ui-canvas/components/Rulers';
import { kitIcons } from '@weasel-js/ui-canvas/kit-icons';
import { ActionButton } from '../16-tools/ActionButton';
import { ARRANGE } from './arrange';
import { StoatMenuBar } from './StoatMenuBar';
import { useShownPages } from '../23-containers/paper';
import { omissionNote, useStoatClipboard } from './clipboard';
import { CommandDialogs } from './CommandDialogs';
import { VIEWPORT, useCommands } from '../27-clipboard/commands';
import { FIRST_GRID, GRID_KEY, ID, PAGE_SIZE, STOAT_SCENE } from '../27-clipboard/document';
import { BoxColorSlider } from '../27-clipboard/BoxColorSlider';
import { addBox, canAddBox } from '../27-clipboard/edits';
import { DispatchLog, WatchTrace } from '../15-keys/DispatchLog';
import { GridField } from '../20-schemas/GridField';
import { HistoryPanel } from '../07-history/HistoryPanel';
import { icon } from '../../icons.gen';
import { PageCaption } from '../23-containers/PageCaption';
import { useOpeningFit } from '../25-followers/pages';
import { paintAction } from '../27-clipboard/paint';
import { OVERVIEW, useStoatPrefs, useSideWidth } from '../22-editing/prefs';
import { SEAM, useSideFit } from '../21-surfaces/sideFit';
import { PREFS_ID, Preferences } from '../22-editing/Preferences';
import { stoatPresetFor } from './preset';
import { DOCUMENT_UNITS, useRulers } from '../23-containers/rulers';
import { SelectionList, listedOf } from '../27-clipboard/SelectionList';
import { StencilPalette } from './StencilPalette';
import { StylePanel } from '../27-clipboard/StylePanel';
import { STOAT_TOOLS } from '../21-surfaces/tools';
import { TreePanel } from '../23-containers/TreePanel';
import { reportEachPaste } from '../27-clipboard/clipboard';
import { useOverviewFit } from '../23-containers/overviewFit';
import '../27-clipboard/Stoat.css';

/** How far past the pages the view may pan, in world units. */
const PAN_MARGIN = 200;
/** Where the grid is drawn in a document with no pages: one page's rect at the world origin. */
const NO_PAGES = { x: 0, y: 0, ...PAGE_SIZE };
/** The paper's color. */
const PAPER = '#ffffff';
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
  // The pages where the page run's layout put them, the shown ones, which get paper and a caption, and the
  // box around them all.
  const pages = usePlacedPages(scene);
  const shownPages = useShownPages(scene, pages);
  const paper = useMemo(() => createPagesLayer(shownPages, { fill: PAPER }), [shownPages]);
  // The box is a new object only when its numbers change, so renaming a page does not fit the overview again.
  const { x, y, width, height } = pagesBounds(pages) ?? NO_PAGES;
  const run = useMemo(() => ({ x, y, width, height }), [x, y, width, height]);
  const panLimit = useMemo(() => ({
    x: run.x - PAN_MARGIN, y: run.y - PAN_MARGIN, width: run.width + 2 * PAN_MARGIN, height: run.height + 2 * PAN_MARGIN,
  }), [run]);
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
  // The rest of Stoat's commands: saving and opening, zooming, fitting and turning pages, adding one, recoloring,
  // and moving the group, each an action. Open reports what it did to the status line.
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
  // The sidebar's width, which the seam beside it sets: a preference, so a reload keeps it. The frame may leave it
  // less, which only what is shown follows; the panels are never narrower than the overview they hold.
  const side = useSideWidth(prefs);
  const fit = useSideFit(side.value, OVERVIEW.width);
  // The canvas fills its stage, so it opens on the first page, whole, once the layout around it has settled.
  useOpeningFit(canvas, shownPages, fit.settled);
  return (
    <div className="stoat">
      {/* --8<-- [start:menu-hosts] */}
      {/* The command palette and the shortcut sheet, each opened by an action a row can name. */}
      <CommandDialogs />
      {/* File, Edit, Arrange, View, and Help: every command Stoat has, each row an action's label and its state,
          and a few preferences beside them. */}
      <StoatMenuBar prefs={prefs} />
      {/* Draws whichever menu the host has open, wherever on the page it was asked for. */}
      <ContextMenuHost />
      {/* --8<-- [end:menu-hosts] */}
      {/* The preferences dialog, opened by a command that the File menu and the toolbar name. */}
      <Preferences prefs={prefs} />
      {/* The commands reached for most, as the same actions' glyphs. A group's buttons sit tight together. */}
      <Bar label="Toolbar" wrap>
        <Bar.Group>
          <ActionButton id="stoat.save" />
          <ActionButton id="stoat.open" />
          <ActionButton id={PREFS_ID} />
        </Bar.Group>
        <Bar.Group>
          <ActionButton id="stoat.zoomIn" />
          <ActionButton id="stoat.zoomOut" />
          <ActionButton id="stoat.fitPage" />
          <ActionButton id="stoat.actualSize" />
        </Bar.Group>
        <Bar.Group>
          <ActionButton id="stoat.nextPage" />
          <ActionButton id="stoat.addPage" />
        </Bar.Group>
        <Bar.Group>
          <ActionButton id="stoat.addBox" />
          <ActionButton id="duplicate" />
          <ActionButton id="delete" />
        </Bar.Group>
        {/* The kit's clipboard actions, on since Chapter 17 and refusing until Chapter 27 gave them a clipboard. */}
        <Bar.Group>
          <ActionButton id="clipboard.cut" />
          <ActionButton id="clipboard.copy" />
          <ActionButton id="clipboard.paste" />
        </Bar.Group>
        <Bar.Group>
          <ActionButton id="group" />
          <ActionButton id="ungroup" />
          <ActionButton
            id="nudge.right" params={{ magnitude: 'big' }} label="Nudge right 10" icon={icon('ui:arrowRight')}
          />
        </Bar.Group>
        <Bar.Group>
          <ActionButton id="undo" />
          <ActionButton id="redo" />
        </Bar.Group>
        <Bar.Group>
          <ActionButton id="stoat.paint" />
        </Bar.Group>
        <ColorField aria-label="Paint color" value={paintColor} onChange={setPaintColor} />
        <Field orientation="row" label="Start's color">
          <BoxColorSlider scene={scene} id={ID.start} />
        </Field>
        <GridField spacing={spacing} onSpacing={setSpacing} />
        {/* What the last Open did: last on the toolbar, so its changing words move nothing. */}
        <Bar.Readout muted>
          <output aria-label="File status">{fileStatus}</output>
        </Bar.Readout>
      </Bar>
      <div
        className="stoat-body" ref={fit.body} data-stacked={fit.stacked || undefined}
        style={{ '--stoat-seam': `${SEAM}px` } as CSSProperties}
      >
        <div className="stoat-main">
          {/* The kit's palette: a button for each tool in the set, from the tools the canvases in scope mount. */}
          <ToolPalette include={STOAT_TOOLS} orientation="horizontal" />
          {/* Box styles to carry onto a page. A click puts one in the middle of this canvas's view. */}
          <StencilPalette canvas={canvas} />
          <div className="stoat-stage">
            {/* Stoat is the page's canvas, so it takes the keys on mount, and only it has the Arrange keymap. The stage
                is positioned, and the text editor mounts its overlay there, over the label being edited. */}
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
        </div>
        {/* The seam between the canvas and the panels: a drag or the arrow keys set the sidebar's width.
            Stacked, there is no seam, and unmounting it cancels a drag in progress, so the forced width is never
            stored. */}
        {!fit.stacked && (
          <ResizeHandle
            className="stoat-seam" invert {...side} value={fit.width} min={fit.min} max={fit.max} aria-label="Resize panels"
          />
        )}
        <Sidebar side="right" aria-label="Panels" className="stoat-side" style={{ '--stoat-side': `${fit.outer}px` } as CSSProperties}>
          <SidebarPanel title="Overview">
            {/* A second canvas: an input scope of its own, with the scene, selection, history, and active tool shared.
                Its text editor mounts its overlay in the canvas's containing block, so this box is positioned. */}
            <div ref={overviewBox} className="stoat-overview" aria-label="Overview" role="group">
              <SceneCanvas
                ref={setOverview}
                viewport={overviewViewport}
                className="stoat-workspace"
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
          </SidebarPanel>
          <SidebarPanel title="Inspector">
            {/* The inspector: each selected node's kind names the property schema it draws, from the canvas's presets.
                Given the document's unit scope, it shows a length in the units the selection's containers declare. */}
            <div role="group" aria-label="Inspector">
              <SelectionPanel
                scene={scene}
                selection={selection}
                features={mainFeatures}
                units={DOCUMENT_UNITS}
                emptyState={<p className="stoat-empty">Nothing selected</p>}
              />
            </div>
          </SidebarPanel>
          <SidebarPanel title="Style">
            {/* The selected boxes' fill and stroke, each a whole paint edited through the kit's style actions. */}
            <StylePanel scene={scene} selection={selection} />
          </SidebarPanel>
          <SidebarPanel title="Boxes">
            <SelectionList scene={scene} selection={selection} pages={pages} />
          </SidebarPanel>
          <SidebarPanel title="Paint order">
            <TreePanel scene={scene} />
          </SidebarPanel>
          <SidebarPanel title="History">
            <HistoryPanel scene={scene} />
          </SidebarPanel>
        </Sidebar>
      </div>
    </div>
  );
}
