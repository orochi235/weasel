import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useElementSize } from '@weasel-js/routing/react';
import {
  HOME_VIEW, SceneCanvas, asNodeId, createPagesLayer, fitViewToPage, nodeShapesOf, useScene, zoomAt,
  type AddNodeSpec, type NodeId, type Paint, type PlacedPage, type SceneCanvasApi,
} from '@weasel-js/core';
import { useSelection } from '@weasel-js/editing';
import { outline } from '@weasel-js/editing/presets';
import { createGridLayer } from '@weasel-js/guides';
import { IconRegistryProvider } from '@weasel-js/icons/react';
import { Bar } from '@weasel-js/ui/components/Bar';
import { Button } from '@weasel-js/ui/components/Button';
import { Field } from '@weasel-js/ui/components/Field';
import { ResizeHandle } from '@weasel-js/ui/components/ResizeHandle';
import { Sidebar } from '@weasel-js/ui/components/Sidebar';
import { SidebarPanel } from '@weasel-js/ui/components/SidebarPanel';
import { Slider } from '@weasel-js/ui/components/Slider';
import { kitIcons } from '@weasel-js/ui-canvas/kit-icons';
import { BOX_PAINTER, LABEL_PAINTER, type StoatData } from './drawBox';
import { BOX_COLORS, ROW_SLOTS, addBox, addedBoxesOf, colorIndexOf, deleteBox, recolor, setBoxColor } from './edits';
import { GROUP_BORDER, groupMembersOf, groupSelection, ungroupSelection } from './groups';
import { HistoryPanel } from './HistoryPanel';
import { PageCaption } from './PageCaption';
import { SelectionList, listedOf } from './SelectionList';
import { TreePanel } from './TreePanel';
import './Stoat.css';

/** The canvas's size in CSS pixels. */
export const CANVAS = { width: 560, height: 320 };
/** The page: a sheet 600 by 300 world units, its top-left corner at the world origin. */
export const PAGE: PlacedPage = { id: 'page-1', index: 0, x: 0, y: 0, width: 600, height: 300 };
/** How far the view may pan: the page with 200 world units around it. */
const PAN_LIMIT = { x: -200, y: -200, width: 1000, height: 700 };
/** How far the buttons may zoom: 25% to 400%. */
const ZOOM_LIMITS = { min: 0.25, max: 4 };
/** The screen point the zoom buttons zoom about: the canvas's center. */
const CENTER = { x: CANVAS.width / 2, y: CANVAS.height / 2 };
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
/** What the canvas does beyond drawing: outline the selection. */
const FEATURES = [outline];

/** How narrow and how wide the sidebar may be dragged, in CSS pixels, and the width of the seam that drags it. */
const SIDE = { min: 200, max: 480, seam: 5 };

/** The widest the sidebar may be in a body `bodyWidth` wide: what the canvas and the seam leave, within `SIDE`. A body
 *  not measured yet, at 0, leaves it at its own maximum. */
function sideMaxIn(bodyWidth: number): number {
  if (bodyWidth === 0) return SIDE.max;
  return Math.min(SIDE.max, Math.max(SIDE.min, bodyWidth - CANVAS.width - SIDE.seam));
}

/** The scene's layers, bottom first. */
export type StoatLayer = 'backdrop' | 'boxes';
/** The backdrop's color. */
export const BACKDROP = '#eef2f7';
/** How far one press of "Turn group" turns it: 15 degrees. */
const TURN = Math.PI / 12;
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

/** A registry of the kit's glyphs above the app, where the kit's components look theirs up by name. */
export function Stoat() {
  return <IconRegistryProvider icons={kitIcons}><StoatEditor /></IconRegistryProvider>;
}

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
    return () => disposers.forEach((dispose) => dispose());
  }, [scene]);
  // --8<-- [start:use-selection]
  // The scene's own selection, which undo restores. A range walks the list's rows.
  const selection = useSelection({ scene, mode: 'multiple', order: () => listedOf(scene).map((n) => n.id) });
  // --8<-- [end:use-selection]
  const [canvas, setCanvas] = useState<SceneCanvasApi | null>(null);
  const zoomBy = (factor: number) => canvas?.setView((view) => zoomAt(view, CENTER, factor, ZOOM_LIMITS));
  const fit = () => canvas?.setView((view) => fitViewToPage(PAGE, CANVAS, view) ?? view);
  // The sidebar's width, which the seam beside it sets. The frame may show less of it than was asked for.
  const [side, setSide] = useState(260);
  const body = useRef<HTMLDivElement>(null);
  const sideMax = sideMaxIn(useElementSize(body).width);
  const sideWidth = Math.min(side, sideMax);
  // One write to the group's pose moves or turns everything in it.
  const moveGroup = () => {
    const pose = scene.get(ID.group)!.pose;
    scene.batch('Move group', () => scene.setPose(ID.group, { ...pose, y: pose.y + 40 }));
  };
  const turnGroup = () => {
    const pose = scene.get(ID.group)!.pose;
    scene.batch('Turn group', () => scene.setPose(ID.group, { ...pose, rotation: (pose.rotation ?? 0) + TURN }));
  };
  const added = addedBoxesOf(scene).length;
  // Ungrouping it removes the group these two buttons move.
  const hasGroup = scene.get(ID.group) !== undefined;
  const color = colorIndexOf(scene, ID.start);
  return (
    <div className="stoat">
      <Bar label="View" wrap>
        <Button onClick={() => zoomBy(1.25)}>Zoom in</Button>
        <Button onClick={() => zoomBy(1 / 1.25)}>Zoom out</Button>
        <Button onClick={fit}>Fit page</Button>
        <Button onClick={() => canvas?.setView(HOME_VIEW)}>100%</Button>
        <Button disabled={!hasGroup} onClick={moveGroup}>Move group</Button>
        <Button disabled={!hasGroup} onClick={turnGroup}>Turn group</Button>
      </Bar>
      <Bar label="Edit" wrap>
        <Button disabled={added >= ROW_SLOTS} onClick={() => addBox(scene)}>Add box</Button>
        <Button disabled={added === 0} onClick={() => deleteBox(scene)}>Delete box</Button>
        <Button onClick={() => recolor(scene)}>Recolor</Button>
        <Button disabled={groupMembersOf(scene, selection.current) === null} onClick={() => groupSelection(scene, selection)}>Group</Button>
        <Button disabled={!selection.current.some((id) => scene.get(id)?.kind === 'group')} onClick={() => ungroupSelection(scene, selection)}>Ungroup</Button>
      </Bar>
      <Bar label="History" wrap>
        <Button disabled={!scene.canUndo()} onClick={() => scene.undo()}>Undo</Button>
        <Button disabled={!scene.canRedo()} onClick={() => scene.redo()}>Redo</Button>
        <Field orientation="row" label="Start's color">
          {/* Each move of a drag folds into one entry; the drag's end seals it, so the next drag starts its own. */}
          <Slider
            className="stoat-color"
            min={0} max={BOX_COLORS.length - 1} step={1}
            thumbs={[{ value: Math.max(color, 0), valueText: BOX_COLORS[Math.max(color, 0)] }]}
            onInput={([thumb]) => setBoxColor(scene, ID.start, BOX_COLORS[thumb.value])}
            onChange={() => scene.history.seal()}
          />
        </Field>
      </Bar>
      <div className="stoat-body" ref={body}>
        <div className="stoat-stage">
          {/* --8<-- [start:scene-canvas] */}
          <SceneCanvas
            ref={setCanvas}
            className="stoat-workspace"
            width={CANVAS.width}
            height={CANVAS.height}
            scene={scene}
            selection={selection}
            features={FEATURES}
            defaultView={FIT}
            viewBounds={PAN_LIMIT}
            layers={{
              grid: { layer: gridLayer },
              page: { layer: pageLayer, before: 'grid' },
            }}
          />
          {/* --8<-- [end:scene-canvas] */}
          <PageCaption canvas={canvas} page={PAGE} />
        </div>
        {/* The seam between the canvas and the panels: a drag or the arrow keys set the sidebar's width. */}
        <ResizeHandle invert value={sideWidth} min={SIDE.min} max={sideMax} onInput={setSide} aria-label="Resize panels" />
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
    </div>
  );
}
