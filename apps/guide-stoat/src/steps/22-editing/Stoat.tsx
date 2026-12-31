import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  HOME_VIEW, SceneCanvas, WeaselProvider, asNodeId, createPagesLayer, defaultCommitAdapter, fitViewToPage, useScene,
  type AddNodeSpec, type RectPose, type SceneCanvasApi, type SceneCanvasSelectTool,
} from '@weasel-js/core';
import { BETWEEN_GESTURES, createToolOptionValues, defineAction, type NodeId } from '@weasel-js/routing';
import { key } from '@weasel-js/gestures';
import type { Paint } from '@weasel-js/paint';
import { useElementSize, useAction, useDepSource, useYoke } from '@weasel-js/routing/react';
import { clampMinSize, useSelection } from '@weasel-js/editing';
import * as presets from '@weasel-js/editing/presets';
import { createGridPreset, createSpacingHintsPreset } from '@weasel-js/guides';
import { usePref, usePrefGroup } from '@weasel-js/prefs/react';
import { Bar } from '@weasel-js/ui/components/Bar';
import { ColorField } from '@weasel-js/ui/components/ColorField';
import { Field } from '@weasel-js/ui/components/Field';
import { KeymapHint } from '@weasel-js/ui/components/KeymapHint';
import { MenuBar } from '@weasel-js/ui/components/MenuBar';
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
import { ARRANGE } from '../15-keys/arrange';
import { useCommands, useOpeningFit } from '../18-picking/commands';
import { GROUP_BORDER } from '../20-schemas/drawBox';
import type { StoatData, StoatLayer } from '../18-picking/model';
import { BoxColorSlider } from '../18-picking/BoxColorSlider';
import { addBox, canAddBox } from '../18-picking/edits';
import { DispatchLog, WatchTrace } from '../15-keys/DispatchLog';
import { GridField } from '../20-schemas/GridField';
import { HistoryPanel } from '../07-history/HistoryPanel';
import { icon } from '../../icons.gen';
import { MENU_BAR } from './menus';
import { PageCaption } from '../03-view/PageCaption';
import { paintAction } from '../18-picking/paint';
import { OVERVIEW, useStoatPrefs, useSideWidth } from './prefs';
import { PREFS_ID, Preferences } from './Preferences';
import { stoatPresetFor } from './preset';
import { useRulers } from '../21-surfaces/rulers';
import { SelectionList, listedOf } from '../18-picking/SelectionList';
import { SEAM, useSideFit } from '../21-surfaces/sideFit';
import { StylePanel } from './StylePanel';
import { STOAT_TOOLS } from '../21-surfaces/tools';
import { TreePanel } from '../06-ops/TreePanel';
import { PAGE } from '../03-view/page';
import './Stoat.css';

/** How far the view may pan: the page with 200 world units around it. */
const PAN_LIMIT = { x: -200, y: -200, width: 1000, height: 700 };
/** The last box's fill: a gradient across the box, left to right, in `'bounds'` units so it moves with it. */
const DONE_FILL: Paint = {
  kind: 'linear-gradient',
  from: { x: 0, y: 0.5 },
  to: { x: 1, y: 0.5 },
  stops: [{ offset: 0, color: '#fdd0a2' }, { offset: 1, color: '#fd8d3c' }],
  units: 'bounds',
};

const pageLayer = createPagesLayer([PAGE], { fill: '#ffffff' });
/** The document value holding the grid's spacing in world units. It saves with the file and undoes with the rest. */
const GRID_KEY = 'stoat:grid';
/** The spacing a new document starts with. */
const FIRST_GRID = 20;
/** Snapping to the other boxes and groups: lines through their edges and centers, and the gaps already between
 *  them. Holding Alt over one measures its distance from the selection. The backdrop and links offer nothing. */
const spacingHints = (snaps: boolean) => createSpacingHintsPreset({
  align: snaps,
  spacing: snaps,
  filter: (node) => node.kind === 'group' || (node.data as { role?: string } | undefined)?.role === 'box',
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

/** The backdrop's color. */
export const BACKDROP = '#eef2f7';
/** The most undo entries Stoat keeps. A push past it drops the oldest. */
const HISTORY_LIMIT = 20;
/** The color Paint starts with: a pale yellow no box opens in. */
const FIRST_PAINT = '#ffeda0';

/** A box's label: a child that fills its box, so its pose is the box's own corner and size, in the box's frame. */
const label = (parent: NodeId, text: string): AddNodeSpec<StoatData, StoatLayer> => ({
  id: asNodeId(`${parent}-label`), parent, kind: 'mark', layer: 'boxes', pickable: false,
  pose: { x: 0, y: 0, width: 120, height: 80 }, data: { role: 'label', text },
});

/** Node ids are branded strings: `asNodeId` makes one from a name the app chooses. */
const ID = {
  backdrop: asNodeId('backdrop'), start: asNodeId('start'), group: asNodeId('group'),
  work: asNodeId('work'), done: asNodeId('done'),
};

/** A provider above the app, so the buttons outside the canvas reach the actions the canvas registers. It also
 *  mounts the registry of the kit's glyphs, where the kit's components look theirs up by name. */
export function Stoat() {
  return <WeaselProvider icons={kitIcons}><StoatEditor /></WeaselProvider>;
}

function StoatEditor() {
  const scene = useScene<StoatData, StoatLayer>({
    systemLayers: [{ id: 'backdrop', locked: true }, { id: 'boxes' }],
    historyLimit: HISTORY_LIMIT,
    doc: { [GRID_KEY]: FIRST_GRID },
    initial: [
      { id: ID.backdrop, kind: 'mark', layer: 'backdrop', pose: { x: 20, y: 20, width: 560, height: 140 }, data: { role: 'backdrop', fill: { paint: { color: BACKDROP } } } },
      { id: ID.start, kind: 'mark', layer: 'boxes', pose: { x: 40, y: 40, width: 120, height: 80 }, data: { role: 'box', fill: { paint: { color: '#9ecae1' } }, stroke: { paint: { color: '#3182bd' }, width: 2 } } },
      label(ID.start, 'Start'),
      // The group's pose is a frame: its members' poses below are relative to its corner, at (210, 30).
      { id: ID.group, kind: 'group', layer: 'boxes', pose: { x: 210, y: 30, width: 320, height: 100 }, data: { role: 'group', border: GROUP_BORDER } },
      { id: ID.work, parent: ID.group, kind: 'mark', layer: 'boxes', pose: { x: 10, y: 10, width: 120, height: 80 }, data: { role: 'box', fill: { paint: { color: '#a1d99b' } }, stroke: { paint: { color: '#31a354' }, width: 2 } } },
      label(ID.work, 'Work'),
      { id: ID.done, parent: ID.group, kind: 'mark', layer: 'boxes', pose: { x: 190, y: 10, width: 120, height: 80 }, data: { role: 'box', fill: { paint: DONE_FILL }, stroke: { paint: { color: '#e6550d' }, width: 2, dash: [6, 4] } } },
      label(ID.done, 'Done'),
    ],
  });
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
  const { rulers, preset: rulersPreset, guides, clearGuides } = useRulers();
  // What each canvas does beyond drawing: every kit behavior, Stoat's own, the spacing hints, snapping to the other
  // boxes where the preferences ask for it, and the grid, drawn and snapped to, a darker line every `accentEvery`. Both
  // take the document's guides, drawn and snapped to. The main canvas adds its rulers while the preferences show them.
  // The box tool reads the "New boxes" colors from `prefs` as each box is drawn.
  const boxes = useMemo(() => stoatPresetFor(prefs), [prefs]);
  const features = useMemo(
    () => [
      presets.draw, boxes, snap.toBoxes ? ALIGNMENT : MEASURE_ONLY,
      createGridPreset({ spacing, accentEvery, bounds: () => PAGE }), guides,
    ],
    [boxes, spacing, accentEvery, snap.toBoxes, guides],
  );
  const mainFeatures = useMemo(
    () => [...features, ...(showRulers ? [rulersPreset] : [])],
    [features, rulersPreset, showRulers],
  );
  // Where the tools' options are kept: one store both canvases tune their actions from and the options bar writes.
  const [toolOptions] = useState(createToolOptionValues);
  const [fileStatus, setFileStatus] = useState('');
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
  // Open replaces the document in the same scene. What React holds about the last one is keyed by `documentKey`, and
  // the guides placed over it are dropped, outside the history.
  const [documentKey, setDocumentKey] = useState(0);
  const didLoad = useCallback(() => {
    setDocumentKey((k) => k + 1);
    clearGuides();
  }, [clearGuides]);
  // The rest of Stoat's commands: saving and opening, zooming, fitting, recoloring, and moving the group, each an
  // action. Open reports what it did to the status line.
  useCommands({ scene, canvas, group: ID.group, report: setFileStatus, didLoad });
  // The sidebar's width, which the seam beside it sets: a preference, so a reload keeps it. The frame may leave it
  // less, which only what is shown follows, and the seam goes no narrower than the overview the sidebar holds.
  // The overview shows the page, fitted to the size its box is drawn at, again as the box changes; a box not laid
  // out yet, at 0, fits nothing.
  const [overview, setOverview] = useState<SceneCanvasApi | null>(null);
  const overviewBox = useRef<HTMLDivElement>(null);
  const { width: boxWidth, height: boxHeight } = useElementSize(overviewBox);
  useEffect(() => {
    if (boxWidth === 0 || boxHeight === 0) return;
    overview?.setView(fitViewToPage(PAGE, { width: boxWidth, height: boxHeight }, HOME_VIEW) ?? HOME_VIEW);
  }, [overview, boxWidth, boxHeight]);
  const side = useSideWidth(prefs);
  const fit = useSideFit(side.value, OVERVIEW.width);
  // The opening fit waits for the panels to be fitted, so it fits the canvas the frame leaves.
  useOpeningFit(canvas, fit.settled);
  return (
    <div className="stoat">
      {/* The preferences dialog, opened by a command that the File menu and the toolbar name. */}
      <Preferences prefs={prefs} />
      {/* File, Edit, Arrange, and View: every command Stoat has, each row an action's label and its state. */}
      <MenuBar className="stoat-menubar" schema={MENU_BAR} />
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
          <ActionButton id="stoat.addBox" />
          <ActionButton id="duplicate" />
          <ActionButton id="delete" />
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
          <BoxColorSlider key={documentKey} scene={scene} id={ID.start} />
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
          <div className="stoat-stage">
            {/* Stoat is the page's canvas, so it takes the keys on mount, and only it has the Arrange keymap. */}
            <SceneCanvas
              ref={setCanvas}
              className="stoat-workspace"
              scene={scene}
              selection={selection}
              features={mainFeatures}
              snap={snap.on ? SNAP_ON : SNAP_OFF}
              selectTool={DRAG_OPTIONS}
              viewBounds={PAN_LIMIT}
              layers={{ page: { layer: pageLayer, before: 'grid' } }}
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
            {/* The rulers' chrome, over the canvas's top and left edges; the canvas's entry takes the drags. */}
            {showRulers && <Rulers rulers={rulers} />}
            <PageCaption canvas={canvas} page={PAGE} />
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
            {/* A second canvas: an input scope of its own, with the scene, selection, history, and active tool shared. */}
            <div ref={overviewBox} className="stoat-overview" aria-label="Overview" role="group">
              <SceneCanvas
                ref={setOverview}
                className="stoat-workspace"
                scene={scene}
                selection={selection}
                features={features}
                snap={snap.on ? SNAP_ON : SNAP_OFF}
                selectTool={DRAG_OPTIONS}
                layers={{ page: { layer: pageLayer, before: 'grid' } }}
                yoke={yoke}
                toolOptionValues={toolOptions}
              >
                <WatchTrace />
              </SceneCanvas>
            </div>
          </SidebarPanel>
          <SidebarPanel title="Inspector">
            {/* The inspector: each selected node's kind names the property schema it draws, from the canvas's presets. */}
            <div role="group" aria-label="Inspector">
              <SelectionPanel
                scene={scene}
                selection={selection}
                features={mainFeatures}
                emptyState={<p className="stoat-empty">Nothing selected</p>}
              />
            </div>
          </SidebarPanel>
          <SidebarPanel title="Style">
            {/* The selected boxes' fill and stroke, each a whole paint edited through the kit's style actions. */}
            <StylePanel scene={scene} selection={selection} />
          </SidebarPanel>
          <SidebarPanel title="Boxes">
            <SelectionList scene={scene} selection={selection} />
          </SidebarPanel>
          <SidebarPanel title="Paint order">
            <TreePanel scene={scene} />
          </SidebarPanel>
          <SidebarPanel title="History">
            <HistoryPanel key={documentKey} scene={scene} />
          </SidebarPanel>
        </Sidebar>
      </div>
    </div>
  );
}
