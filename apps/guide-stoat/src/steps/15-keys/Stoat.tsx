import { useElementSize } from '@weasel-js/routing/react';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  BETWEEN_GESTURES, HOME_VIEW, SceneCanvas, WeaselProvider, asNodeId, createPagesLayer, defaultCommitAdapter, defineAction,
  fitViewToPage, key, nodeShapesOf, useAction, useDepSource, useScene, type ActionsProp, type AddNodeSpec, type NodeId,
  type Paint, type PlacedPage, type RectPose, type SceneCanvasApi, type SceneCanvasSelectTool,
} from '@weasel-js/core';
import { clampMinSize, useSelection } from '@weasel-js/editing';
import { align, delete as del, duplicate, group, move, nudge, outline, resize } from '@weasel-js/editing/presets';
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
import { Slider } from '@weasel-js/ui/components/Slider';
import { kitIcons } from '@weasel-js/ui-canvas/kit-icons';
import { ActionButton } from './ActionButton';
import { ARRANGE } from './arrange';
import { ACTIONS } from './bindings';
import { useCommands } from './commands';
import { BOX_PAINTER, GROUP_BORDER, GROUP_FACTORIES, LABEL_PAINTER, type StoatData } from './drawBox';
import { BOX_COLORS, ROW_SLOTS, addBox, addedBoxesOf, canSetBoxColor, colorIndexOf, setBoxColor } from './edits';
import { DispatchLog } from './DispatchLog';
import { HistoryPanel } from './HistoryPanel';
import { icon } from '../../icons.gen';
import { MENU_BAR } from './menus';
import { moveBoxesAction } from './move';
import { PageCaption } from './PageCaption';
import { paintAction } from './paint';
import { SelectionList, listedOf } from './SelectionList';
import { TreePanel } from './TreePanel';
import './Stoat.css';

/** The canvas's size in CSS pixels. */
export const CANVAS = { width: 560, height: 320 };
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
/** The view that shows the whole page. */
const FIT = fitViewToPage(PAGE, CANVAS, HOME_VIEW) ?? HOME_VIEW;
const OVERVIEW_FIT = fitViewToPage(PAGE, OVERVIEW, HOME_VIEW) ?? HOME_VIEW;

const pageLayer = createPagesLayer([PAGE], { fill: '#ffffff' });
/** The document value holding the grid's spacing in world units. It saves with the file and undoes with the rest. */
const GRID_KEY = 'stoat:grid';
/** The spacings the Grid select offers, and the one a new document starts with. */
const GRID_SPACINGS = [10, 20, 50];
const FIRST_GRID = 20;
/** What each canvas does beyond drawing: outline the selection, and register the kit's actions for deleting,
 *  duplicating, grouping, nudging, and aligning it. */
const FEATURES = [outline, del, duplicate, group, nudge, align];

/** How narrow and how wide the sidebar may be dragged, in CSS pixels. */
const SIDE = { min: 200, max: 480 };
const MIN_STAGE_WIDTH = 160;
const SEAM_WIDTH = 4;

/** Which move a drag runs: Stoat's own action, or the kit's move and resize presets. */
type Mover = 'own' | 'kit';
/** The "Drag with" select's choices. */
const MOVERS: { value: Mover; label: string }[] = [
  { value: 'kit', label: "the kit's move and resize" },
  { value: 'own', label: "Boxes' own move" },
];
/** Stoat's own move, registered beside Chapter 13's bindings. */
const OWN_ACTIONS: ActionsProp = { ...ACTIONS, 'stoat.move': moveBoxesAction };
/** The kit's move and resize, turned on as presets: `move` drags a body, and `resize` draws handles and binds them. */
const KIT_FEATURES = [...FEATURES, move, resize];
/** The kit's resize holds a box to at least 60 by 40: a behavior folded into every frame of the drag. */
const DRAG_OPTIONS: SceneCanvasSelectTool<RectPose> = {
  resize: { behaviors: [clampMinSize({ minWidth: 60, minHeight: 40 })] },
};

/** The scene's layers, bottom first. */
export type StoatLayer = 'backdrop' | 'boxes';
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
    return () => disposers.forEach((dispose) => dispose());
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
  // --8<-- [start:add-box-action]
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
  // --8<-- [end:add-box-action]
  // The app owns the current color. Publishing it as a dep lets an action read it by name, fresh on each run.
  const [paintColor, setPaintColor] = useState(FIRST_PAINT);
  useDepSource('stoat.color', () => paintColor);
  useAction(paintAction);
  const [canvas, setCanvas] = useState<SceneCanvasApi | null>(null);
  const [mover, setMover] = useState<Mover>('kit');
  // The rest of Stoat's commands: saving and opening, zooming, fitting, recoloring, and moving the group, each an
  // action. Open reports what it did to the status line.
  useCommands({ scene, canvas, group: ID.group, report: setFileStatus });
  // The sidebar's width, which the seam beside it sets.
  const body = useRef<HTMLDivElement>(null);
  const { width: bodyWidth } = useElementSize(body);
  const [side, setSide] = useState(260);
  const sideMax = Math.min(SIDE.max, Math.max(SIDE.min, bodyWidth - MIN_STAGE_WIDTH - SEAM_WIDTH));
  const sideWidth = Math.min(side, sideMax);
  const color = colorIndexOf(scene, ID.start);
  const canColorStart = canSetBoxColor(scene, ID.start);
  const colorEdit = useRef<ReturnType<typeof scene.history.beginJournal> | null>(null);
  const previewColor = (index: number) => {
    if (index < 0 || canSetBoxColor(scene, ID.start) !== true) return;
    if (!colorEdit.current?.isActive()) colorEdit.current = scene.history.beginJournal({ label: 'Color' });
    setBoxColor(scene, ID.start, BOX_COLORS[index]);
  };
  const finishColor = (cancel: boolean) => {
    const edit = colorEdit.current;
    colorEdit.current = null;
    if (edit?.isActive()) {
      if (cancel) edit.cancel();
      else edit.commit();
    }
    scene.history.seal();
  };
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
          <Slider
            className="stoat-color"
            min={color < 0 ? -1 : 0} max={BOX_COLORS.length - 1} step={1}
            disabled={canColorStart !== true}
            disabledReason={canColorStart === true ? undefined : canColorStart}
            thumbs={[{ value: color, valueText: color < 0 ? 'Outside the palette' : BOX_COLORS[color] }]}
            onInput={([thumb]) => previewColor(thumb.value)}
            onChange={() => finishColor(false)}
            onCancel={() => finishColor(true)}
          />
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
      <div className="stoat-body" ref={body}>
        <div className="stoat-main">
          <div className="stoat-stage">
            {/* --8<-- [start:scene-canvas] */}
            {/* Stoat is the page's canvas, so it takes the keys on mount, and only it has the Arrange keymap. */}
            <SceneCanvas
              ref={setCanvas}
              className="stoat-workspace"
              width={CANVAS.width}
              height={CANVAS.height}
              scene={scene}
              selection={selection}
              features={mover === 'kit' ? KIT_FEATURES : FEATURES}
              insertNodeFactories={GROUP_FACTORIES}
              actions={mover === 'kit' ? ACTIONS : OWN_ACTIONS}
              selectTool={DRAG_OPTIONS}
              defaultView={FIT}
              viewBounds={PAN_LIMIT}
              layers={{
                grid: { layer: gridLayer },
                page: { layer: pageLayer, before: 'grid' },
              }}
              claimKeys
              ambient={ARRANGE}
            >
              {/* The kit's list of the open keymap's keys, docked in a corner of this canvas. */}
              <KeymapHint className="stoat-keymap" />
            </SceneCanvas>
            {/* --8<-- [end:scene-canvas] */}
            <PageCaption canvas={canvas} page={PAGE} />
          </div>
          <DispatchLog />
        </div>
        {/* The seam between the canvas and the panels: a drag or the arrow keys set the sidebar's width. */}
        <ResizeHandle className="stoat-seam" invert value={sideWidth} min={SIDE.min} max={sideMax} onInput={setSide} aria-label="Resize panels" />
        <Sidebar side="right" aria-label="Panels" className="stoat-side" style={{ '--stoat-side': `${sideWidth}px` } as CSSProperties}>
          {/* --8<-- [start:sidebar-panel] */}
          <SidebarPanel title="Overview">
            {/* A second canvas: an input scope of its own, with the scene, selection, and history shared. */}
            <div aria-label="Overview" role="group">
              <SceneCanvas
                className="stoat-workspace"
                width={OVERVIEW.width}
                height={OVERVIEW.height}
                scene={scene}
                selection={selection}
                features={FEATURES}
                insertNodeFactories={GROUP_FACTORIES}
                actions={ACTIONS}
                defaultView={OVERVIEW_FIT}
                layers={{ page: { layer: pageLayer, before: 'scene' } }}
              />
            </div>
          </SidebarPanel>
          {/* --8<-- [end:sidebar-panel] */}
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
