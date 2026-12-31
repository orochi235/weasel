import { useElementSize, useAction } from '@weasel-js/routing/react';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  HOME_VIEW, SceneCanvas, WeaselProvider, asNodeId, createPagesLayer, fitViewToPage, nodeShapesOf, useScene,
  type AddNodeSpec, type Scene, type SceneCanvasApi,
} from '@weasel-js/core';
import { defineAction, type NodeId, type SelectionApi } from '@weasel-js/routing';
import type { Paint } from '@weasel-js/paint';
import { useSelection } from '@weasel-js/editing';
import { delete as del, duplicate, group, nudge, outline } from '@weasel-js/editing/presets';
import { createGridLayer } from '@weasel-js/guides';
import { Bar } from '@weasel-js/ui/components/Bar';
import { Field } from '@weasel-js/ui/components/Field';
import { MenuBar } from '@weasel-js/ui/components/MenuBar';
import { ResizeHandle } from '@weasel-js/ui/components/ResizeHandle';
import { Sidebar } from '@weasel-js/ui/components/Sidebar';
import { SidebarPanel } from '@weasel-js/ui/components/SidebarPanel';
import { kitIcons } from '@weasel-js/ui-canvas/kit-icons';
import { ActionButton } from './ActionButton';
import { useCommands } from './commands';
import { BOX_PAINTER, GROUP_BORDER, GROUP_FACTORIES, LABEL_PAINTER } from './drawBox';
import type { StoatData, StoatLayer } from './model';
import { addBox, canAddBox } from './edits';
import { BoxColorSlider } from './BoxColorSlider';
import { HistoryPanel } from '../07-history/HistoryPanel';
import { icon } from '../../icons.gen';
import { MENU_BAR } from './menus';
import { PageCaption } from '../03-view/PageCaption';
import { SelectionList, listedOf } from './SelectionList';
import { TreePanel } from '../06-ops/TreePanel';
import { CANVAS, PAGE } from '../03-view/page';
import './Stoat.css';
import { useSeamWidth } from '../05-tree/sideFit';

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

const pageLayer = createPagesLayer([PAGE], { fill: '#ffffff' });
/** A line every 20 world units and a darker one every 100, drawn on the page and nowhere else. */
const gridLayer = createGridLayer({ spacing: 20, accentEvery: 5, bounds: () => PAGE });
// --8<-- [start:features]
/** What the canvas does beyond drawing: outline the selection, and register the kit's actions for deleting,
 *  duplicating, grouping, and nudging it. */
const FEATURES = [outline, del, duplicate, group, nudge];
// --8<-- [end:features]

/** How narrow and how wide the sidebar may be dragged, in CSS pixels. */
const SIDE = { min: 200, max: 480 };
/** The least canvas the sidebar leaves before it has given all it can, and the seam's width, in CSS pixels. */
const MIN_STAGE_WIDTH = 160;
const SEAM_WIDTH = 5;

/** The backdrop's color. */
export const BACKDROP = '#eef2f7';
/** The most undo entries Stoat keeps. A push past it drops the oldest. */
const HISTORY_LIMIT = 20;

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

// --8<-- [start:stoat]
/** A provider above the app, so the buttons outside the canvas reach the actions the canvas registers. It also
 *  mounts the registry of the kit's glyphs, where the kit's components look theirs up by name. */
export function Stoat() {
  return <WeaselProvider icons={kitIcons}><StoatEditor /></WeaselProvider>;
}
// --8<-- [end:stoat]

function StoatEditor() {
  const scene = useScene<StoatData, StoatLayer>({
    systemLayers: [{ id: 'backdrop', locked: true }, { id: 'boxes' }],
    historyLimit: HISTORY_LIMIT,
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
  // The scene's own selection, which undo restores. A range walks the list's rows.
  const selection = useSelection({ scene, mode: 'multiple', order: () => listedOf(scene).map((n) => n.id) });
  // --8<-- [start:add-box-action]
  // Stoat's own action: declared once, registered for this component's lifetime, refusing with a reason.
  const addBoxAction = useMemo(() => defineAction({
    id: 'stoat.addBox',
    label: 'Add box',
    icon: icon('ui:add'),
    invoker: { timing: 'immediate', run: () => addBox(scene) },
    enabled: () => canAddBox(scene),
  }), [scene]);
  useAction(addBoxAction);
  // --8<-- [end:add-box-action]
  const [canvas, setCanvas] = useState<SceneCanvasApi | null>(null);
  // The rest of Stoat's commands: zooming, fitting, recoloring, and moving the group, each an action.
  useCommands({ scene, canvas, group: ID.group });
  return (
    <div className="stoat">
      {/* --8<-- [start:menu-bar] */}
      {/* Edit, Arrange, and View: every command Stoat has, each row an action's label and its state. */}
      <MenuBar className="stoat-menubar" schema={MENU_BAR} />
      {/* The commands reached for most, as the same actions' glyphs. A group's buttons sit tight together. */}
      <Bar label="Toolbar" wrap>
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
          {/* --8<-- [start:action-button] */}
          <ActionButton
            id="nudge.right" params={{ magnitude: 'big' }} label="Nudge right 10" icon={icon('ui:arrowRight')}
          />
          {/* --8<-- [end:action-button] */}
        </Bar.Group>
        <Bar.Group>
          <ActionButton id="undo" />
          <ActionButton id="redo" />
        </Bar.Group>
        {/* --8<-- [end:menu-bar] */}
        <Field orientation="row" label="Start's color">
          <BoxColorSlider scene={scene} id={ID.start} />
        </Field>
      </Bar>
      <StoatBody scene={scene} selection={selection} canvas={canvas} setCanvas={setCanvas} />
    </div>
  );
}

/** The canvas, the seam, and the panels, side by side. */
function StoatBody({ scene, selection, canvas, setCanvas }: {
  scene: Scene<StoatData, StoatLayer>;
  selection: SelectionApi;
  canvas: SceneCanvasApi | null;
  setCanvas: (canvas: SceneCanvasApi | null) => void;
}) {
  // The sidebar's width, which the seam beside it sets. The frame may show less of it than was asked for.
  const { width: side, edits: sideEdits } = useSeamWidth(260);
  const body = useRef<HTMLDivElement>(null);
  const { width: bodyWidth } = useElementSize(body);
  // The sidebar gives way before the canvas does, and in a frame too narrow for both it narrows below its minimum
  // rather than take the least canvas.
  const sideMin = Math.min(SIDE.min, Math.max(0, bodyWidth - MIN_STAGE_WIDTH - SEAM_WIDTH));
  const sideMax = Math.min(SIDE.max, Math.max(sideMin, bodyWidth - CANVAS.width - SEAM_WIDTH));
  const sideWidth = Math.min(Math.max(sideMin, side), sideMax);
  return (
    <div className="stoat-body" ref={body} style={{ '--stoat-seam': `${SEAM_WIDTH}px` } as CSSProperties}>
      <div className="stoat-stage">
        <SceneCanvas
          ref={setCanvas}
          className="stoat-workspace"
          width={CANVAS.width}
          height={CANVAS.height}
          scene={scene}
          selection={selection}
          features={FEATURES}
          insertNodeFactories={GROUP_FACTORIES}
          defaultView={FIT}
          viewBounds={PAN_LIMIT}
          layers={{
            grid: { layer: gridLayer },
            page: { layer: pageLayer, before: 'grid' },
          }}
        />
        <PageCaption canvas={canvas} page={PAGE} />
      </div>
      {/* The seam between the canvas and the panels: a drag or the arrow keys set the sidebar's width. */}
      <ResizeHandle className="stoat-seam" invert value={sideWidth} min={sideMin} max={sideMax} {...sideEdits} aria-label="Resize panels" />
      <Sidebar side="right" aria-label="Panels" className="stoat-side" style={{ '--stoat-side': `${sideWidth}px` } as CSSProperties}>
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
  );
}
