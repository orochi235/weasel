import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useElementSize } from '@weasel-js/routing/react';
import {
  BETWEEN_GESTURES, HOME_VIEW, SceneCanvas, WeaselProvider, asNodeId, createPagesLayer, defaultCommitAdapter, defineAction,
  fitViewToPage, key, nodeShapesOf, useAction, useDepSource, useScene, useYoke, type ActionsProp, type AddNodeSpec, type NodeId,
  type Paint, type PlacedPage, type RectPose, type SceneCanvasApi, type SceneCanvasSelectTool,
} from '@weasel-js/core';
import { clampMinSize, useSelection } from '@weasel-js/editing';
import { align, delete as del, duplicate, group, insert, move, nudge, outline, resize } from '@weasel-js/editing/presets';
import { createGridLayer } from '@weasel-js/guides';
import { Bar } from '@weasel-js/ui/components/Bar';
import { ColorField } from '@weasel-js/ui/components/ColorField';
import { Field } from '@weasel-js/ui/components/Field';
import { KeymapHint } from '@weasel-js/ui/components/KeymapHint';
import { MenuBar } from '@weasel-js/ui/components/MenuBar';
import { ResizeHandle } from '@weasel-js/ui/components/ResizeHandle';
import { Select } from '@weasel-js/ui/components/Select';
import { Sidebar } from '@weasel-js/ui/components/Sidebar';
import { SidebarPanel } from '@weasel-js/ui/components/SidebarPanel';
import { ToolPalette } from '@weasel-js/ui/components/ToolPalette';
import { kitIcons } from '@weasel-js/ui-canvas/kit-icons';
import { ActionButton } from './ActionButton';
import { ARRANGE } from '../15-keys/arrange';
import { ACTIONS } from './bindings';
import { BoxInsert } from './BoxInsert';
import { useCommands, useOpeningFit } from './commands';
import { BOX_PAINTER, GROUP_BORDER, GROUP_FACTORIES, LABEL_PAINTER } from '../09-actions/drawBox';
import type { StoatData, StoatLayer } from '../09-actions/model';
import { BoxColorSlider } from './BoxColorSlider';
import { ROW_SLOTS, addBox, addedBoxesOf } from './edits';
import { DispatchLog } from '../14-drags/DispatchLog';
import { HistoryPanel } from '../09-actions/HistoryPanel';
import { icon } from '../../icons.gen';
import { MENU_BAR } from '../15-keys/menus';
import { moveBoxesAction } from './move';
import { PageCaption } from '../03-view/PageCaption';
import { paintAction } from '../11-save/paint';
import { SelectionList, listedOf } from '../10-deps/SelectionList';
import { STOAT_TOOLS, TOOLS } from './tools';
import { TreePanel } from '../09-actions/TreePanel';
import './Stoat.css';

/** The overview's size in CSS pixels: a second canvas on the same scene, showing the whole page. */
const OVERVIEW = { width: 240, height: 130 };
/** The page: a sheet 600 by 300 world units, its top-left corner at the world origin. */
export const PAGE: PlacedPage = { id: 'page-1', index: 0, x: 0, y: 0, width: 600, height: 300 };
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
const OVERVIEW_FIT = fitViewToPage(PAGE, OVERVIEW, HOME_VIEW) ?? HOME_VIEW;

const pageLayer = createPagesLayer([PAGE], { fill: '#ffffff' });
/** The document value holding the grid's spacing in world units. It saves with the file and undoes with the rest. */
const GRID_KEY = 'stoat:grid';
/** The spacings the Grid select offers, and the one a new document starts with. */
const GRID_SPACINGS = [10, 20, 50];
const FIRST_GRID = 20;
/** What each canvas does beyond drawing: outline the selection, register the kit's actions for deleting,
 *  duplicating, grouping, nudging, and aligning it, and offer the kit's `insert` action and dep to a tool that binds it. */
const FEATURES = [outline, del, duplicate, group, nudge, align, insert];

/** How wide the sidebar may be dragged, in CSS pixels: no narrower than the overview it holds, beside whatever its
 *  border and scrollbar take, and no wider than leaves the canvas `stage` across and the seam its own width. */
const SIDE = { max: 480, stage: 160, seam: 4 };

/** The sidebar's width bounds in a body `bodyWidth` wide, given the width its border and scrollbar take, and whether
 *  the body is too narrow for them beside the least canvas, so the panels go under it. A body not measured yet, at
 *  0, gives the full range. */
function sideBounds(bodyWidth: number, chrome: number) {
  const min = OVERVIEW.width + chrome;
  const room = bodyWidth - SIDE.stage - SIDE.seam;
  const max = bodyWidth === 0 ? SIDE.max : Math.min(SIDE.max, Math.max(min, room));
  return { min, max, stacked: bodyWidth > 0 && room < min };
}

/** Which move a drag runs: Stoat's own action, or the kit's move and resize presets. */
type Mover = 'own' | 'kit';
/** The "Drag with" select's choices. */
const MOVERS: { value: Mover; label: string }[] = [
  { value: 'kit', label: "the kit's move and resize" },
  { value: 'own', label: "Boxes' own move" },
];
/** Stoat's own move, registered beside Chapter 13's actions. */
const OWN_ACTIONS: ActionsProp = { ...ACTIONS, 'stoat.move': moveBoxesAction };
/** The kit's move and resize, turned on as presets: `move` drags a body, and `resize` draws handles and binds them. */
const KIT_FEATURES = [...FEATURES, move, resize];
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
  useEffect(() => {
    const shapes = nodeShapesOf(scene);
    const disposers = [shapes.register(BOX_PAINTER), shapes.register(LABEL_PAINTER)];
    return () => disposers.forEach((dispose) => { dispose(); });
  }, [scene]);
  // A restored entry's ops that wrote no scene state, such as a selection change, apply through this adapter.
  useEffect(() => {
    const adapter = defaultCommitAdapter(scene);
    scene.setHistoryAdapter(() => adapter);
    return () => scene.setHistoryAdapter(null);
  }, [scene]);
  // The grid reads its spacing from the document: a line every `spacing` world units, a darker one every fifth.
  const spacing = scene.doc.get<number>(GRID_KEY) ?? FIRST_GRID;
  const gridLayer = useMemo(() => createGridLayer({ spacing, accentEvery: 5, bounds: () => PAGE }), [spacing]);
  const setSpacing = (next: number) => scene.batch('Grid', () => scene.doc.set(GRID_KEY, next));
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
    enabled: () => addedBoxesOf(scene).length < ROW_SLOTS || 'The row is full',
  }), [scene]);
  useAction(addBoxAction);
  // The app owns the current color. Publishing it as a dep lets an action read it by name, fresh on each run.
  const [paintColor, setPaintColor] = useState(FIRST_PAINT);
  useDepSource('stoat.color', () => paintColor);
  useAction(paintAction);
  const [canvas, setCanvas] = useState<SceneCanvasApi | null>(null);
  // --8<-- [start:yoke]
  // Both canvases join one yoke, so they have one active tool between them.
  const yoke = useYoke();
  // --8<-- [end:yoke]
  const [mover, setMover] = useState<Mover>('kit');
  // The rest of Stoat's commands: saving and opening, zooming, fitting, recoloring, and moving the group, each an
  // action. Open reports what it did to the status line.
  useCommands({ scene, canvas, group: ID.group, report: setFileStatus });
  useOpeningFit(canvas);
  // The sidebar's width, which the seam beside it sets, held between the overview it holds and the room the canvas
  // leaves as the frame narrows.
  const [side, setSide] = useState(260);
  const body = useRef<HTMLDivElement>(null);
  const bodyWidth = useElementSize(body).width;
  const [sideChrome, setSideChrome] = useState(0);
  useLayoutEffect(() => {
    const panels = body.current?.querySelector<HTMLElement>('.stoat-side');
    if (panels) setSideChrome(panels.offsetWidth - panels.clientWidth);
  }, [bodyWidth]);
  const bounds = sideBounds(bodyWidth, sideChrome);
  const sideWidth = Math.min(Math.max(side, bounds.min), bounds.max);
  return (
    <div className="stoat">
      {/* File, Edit, Arrange, and View: every command Stoat has, each row an action's label and its state. */}
      <MenuBar className="stoat-menubar" schema={MENU_BAR} />
      {/* The commands reached for most, as the same actions' glyphs. A group's buttons sit tight together. */}
      <Bar label="Toolbar" wrap>
        <Bar.Group>
          <ActionButton id="stoat.save" />
          <ActionButton id="stoat.open" />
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
          <BoxColorSlider scene={scene} id={ID.start} />
        </Field>
        <Field orientation="row" label="Grid">
          <Select
            width="fit"
            options={GRID_SPACINGS.map((s) => ({ value: s, label: String(s) }))}
            selectedKey={spacing}
            onSelectionChange={setSpacing}
          />
        </Field>
        <Field orientation="row" label="Drag with">
          <Select
            width="fit"
            options={MOVERS}
            selectedKey={mover}
            onSelectionChange={setMover}
          />
        </Field>
        {/* What the last Open did: last on the toolbar, so its changing words move nothing. */}
        <Bar.Readout muted>
          <output aria-label="File status">{fileStatus}</output>
        </Bar.Readout>
      </Bar>
      <div className="stoat-body" ref={body} data-stacked={bounds.stacked || undefined}>
        <div className="stoat-main">
          {/* --8<-- [start:tool-palette] */}
          {/* The kit's palette: a button for each tool in the set, from the tools the canvases in scope mount. */}
          <ToolPalette include={STOAT_TOOLS} orientation="horizontal" />
          {/* --8<-- [end:tool-palette] */}
          <div className="stoat-stage">
            {/* Stoat is the page's canvas, so it takes the keys on mount, and only it has the Arrange keymap. Its child
                covers the kit's `insert` dep with Stoat's own. */}
            <SceneCanvas
              ref={setCanvas}
              className="stoat-workspace"
              scene={scene}
              selection={selection}
              features={mover === 'kit' ? KIT_FEATURES : FEATURES}
              insertNodeFactories={GROUP_FACTORIES}
              actions={mover === 'kit' ? ACTIONS : OWN_ACTIONS}
              selectTool={DRAG_OPTIONS}
              viewBounds={PAN_LIMIT}
              layers={{
                grid: { layer: gridLayer },
                page: { layer: pageLayer, before: 'grid' },
              }}
              // --8<-- [start:keymap-hint]
              claimKeys
              ambient={ARRANGE}
              yoke={yoke}
              tools={TOOLS}
              defaultActiveTool="select"
            >
              {/* The kit's list of the open keymap's keys, docked in a corner of this canvas. */}
              <KeymapHint className="stoat-keymap" />
              <BoxInsert scene={scene} />
            </SceneCanvas>
            {/* --8<-- [end:keymap-hint] */}
            <PageCaption canvas={canvas} page={PAGE} />
          </div>
          <DispatchLog />
        </div>
        {/* The seam between the canvas and the panels: a drag or the arrow keys set the sidebar's width. */}
        <ResizeHandle
          className="stoat-seam" invert value={sideWidth} min={bounds.min} max={bounds.max} onInput={setSide} aria-label="Resize panels"
        />
        <Sidebar side="right" aria-label="Panels" className="stoat-side" style={{ '--stoat-side': `${sideWidth}px` } as CSSProperties}>
          <SidebarPanel title="Overview">
            {/* A second canvas: an input scope of its own, with the scene, selection, history, and active tool shared. */}
            <div aria-label="Overview" role="group">
              {/* --8<-- [start:scene-canvas] */}
              <SceneCanvas
                className="stoat-workspace"
                width={OVERVIEW.width}
                height={OVERVIEW.height}
                scene={scene}
                selection={selection}
                features={FEATURES}
                selectTool={DRAG_OPTIONS}
                insertNodeFactories={GROUP_FACTORIES}
                actions={ACTIONS}
                defaultView={OVERVIEW_FIT}
                layers={{ page: { layer: pageLayer, before: 'scene' } }}
                yoke={yoke}
                tools={TOOLS}
                defaultActiveTool="select"
              >
                <BoxInsert scene={scene} />
              </SceneCanvas>
              {/* --8<-- [end:scene-canvas] */}
            </div>
          </SidebarPanel>
          <SidebarPanel title="Boxes">
            <SelectionList scene={scene} selection={selection} />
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
