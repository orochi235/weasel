import {
  asNodeId, createScene, decodeSnapshot, type AddNodeSpec, type InitialPages, type Page, type RectPose,
  type SavedScene, type Scene,
} from '@weasel-js/core';
import { METRIC_MM } from '@weasel-js/quantity';
import type { NodeId } from '@weasel-js/routing';
import type { Paint, Stroke } from '@weasel-js/paint';
import { EDGE_DERIVE_PATH, withDiagramRegistry } from '@weasel-js/diagram';
import { readStored } from '@weasel-js/editor';
import { EDGE_STROKE, ROUTER } from './diagram';
import { GROUP_BORDER } from '../36-large/drawBox';
import type { BoxData, StoatData, StoatLayer } from './model';
import { labelData } from '../26-text/label';
import { LANE_LAYOUT, LANE_LAYOUT_KEY } from '../25-followers/lane';

/** The document value holding the grid's spacing in world units. It saves with the file and undoes with the rest. */
export const GRID_KEY = 'stoat:grid';
/** The spacing a new document starts with. */
export const FIRST_GRID = 20;
/** The most undo entries Stoat keeps. A push past it drops the oldest. */
const HISTORY_LIMIT = 20;
/** Where the session is kept in `localStorage`: the scene as it stands under one key, its undo stack under the
 *  other. Neither is part of a saved file. The keys carry this chapter's number, so a later chapter's Stoat, on the
 *  same site, never opens on this one's document. */
export const SESSION = { sceneKey: 'stoat.session.47.scene', historyKey: 'stoat.session.47.history' };
/** The backdrop's color. */
const BACKDROP = '#eef2f7';
/** The paper's color: the canvas draws it under the pages, and an export paints it under each page. It is the
 *  document's, as a box's fill is, so no theme changes it. */
export const PAPER = '#ffffff';
/** A page's size, in world units: what a new document's pages have, and what "Add page" adds. */
export const PAGE_SIZE = { width: 600, height: 300 };
/** The pages a new document has, in order. Where each one sits is the page run's layout to decide. */
const PAGES: Page[] = [{ id: 'page-1', ...PAGE_SIZE }, { id: 'page-2', ...PAGE_SIZE }];

/** The last box's fill: a gradient across the box, left to right, in `'bounds'` units so it moves with it. */
const DONE_FILL: Paint = {
  kind: 'linear-gradient',
  from: { x: 0, y: 0.5 },
  to: { x: 1, y: 0.5 },
  stops: [{ offset: 0, color: '#fdd0a2' }, { offset: 1, color: '#fd8d3c' }],
  units: 'bounds',
};

/** Node ids are branded strings: `asNodeId` makes one from a name the app chooses. A page's node takes its page's id. */
export const ID = {
  backdrop: asNodeId('backdrop'), start: asNodeId('start'), group: asNodeId('group'),
  work: asNodeId('work'), done: asNodeId('done'), lane: asNodeId('lane'), later: asNodeId('later'),
  page1: asNodeId('page-1'), page2: asNodeId('page-2'),
  startToWork: asNodeId('start-to-work'), workToDone: asNodeId('work-to-done'),
};

// --8<-- [start:opening-box]
/** An opening box's data: its paint, and an empty participant trait, which gives it the package's four ports, one in
 *  the middle of each edge. */
const box = (fill: Paint, stroke: Stroke): BoxData => ({ role: 'box', fill: { paint: fill }, stroke, diagram: {} });
// --8<-- [end:opening-box]

// --8<-- [start:connector]
/** A connector from the east port of one opening box to the west port of the next, as a connect makes one: the boxes
 *  in `dependsOn`, the ports and the router in its trait, and the package's routing function, saved by its key. Both
 *  boxes are on the first page, so the connector is kept there. */
const connector = (id: NodeId, from: NodeId, to: NodeId): AddNodeSpec<StoatData, StoatLayer> => ({
  id, parent: ID.page1, kind: 'mark', layer: 'boxes', pose: { x: 0, y: 0, width: 0, height: 0 },
  data: { diagram: { from: { port: 'e' }, to: { port: 'w' }, router: ROUTER }, stroke: EDGE_STROKE },
  dependsOn: [from, to], derivePath: EDGE_DERIVE_PATH,
});
// --8<-- [end:connector]

/** A box's label: a child that fills its box, so its pose is the box's own corner and size, in the box's frame. The
 *  pose is the box its text is laid out in. A press passes through it to the box, and a double-click opens its text. */
const label = (parent: NodeId, text: string): AddNodeSpec<StoatData, StoatLayer> => ({
  id: asNodeId(`${parent}-label`), parent, kind: 'mark', layer: 'boxes', pickable: false,
  pose: { x: 0, y: 0, width: 120, height: 80 }, data: labelData(text),
});

/** The backdrop sits on the layer under the pages' layer, and a child may not paint below its parent, so it is on no
 *  page: a node at the top of the tree, placed in world coordinates. */
const BACKDROP_SPEC: AddNodeSpec<StoatData, StoatLayer> = {
  id: ID.backdrop, kind: 'mark', layer: 'backdrop', pose: { x: 20, y: 20, width: 560, height: 140 }, data: { role: 'backdrop', fill: { paint: { color: BACKDROP } } },
};

/** What the pages hold when Stoat opens. Each node names its parent, and its pose is in that parent's frame: a page's,
 *  the group's, or a box's. */
const CONTENT: AddNodeSpec<StoatData, StoatLayer>[] = [
  { id: ID.start, parent: ID.page1, kind: 'mark', layer: 'boxes', pose: { x: 40, y: 40, width: 120, height: 80 }, data: box({ color: '#9ecae1' }, { paint: { color: '#3182bd' }, width: 2 }) },
  label(ID.start, 'Start'),
  // The group's pose is a frame: its members' poses below are relative to its corner, at (210, 30) on the page.
  { id: ID.group, parent: ID.page1, kind: 'group', layer: 'boxes', pose: { x: 210, y: 30, width: 320, height: 100 }, data: { role: 'group', border: GROUP_BORDER } },
  { id: ID.work, parent: ID.group, kind: 'mark', layer: 'boxes', pose: { x: 10, y: 10, width: 120, height: 80 }, data: box({ color: '#a1d99b' }, { paint: { color: '#31a354' }, width: 2 }) },
  label(ID.work, 'Work'),
  { id: ID.done, parent: ID.group, kind: 'mark', layer: 'boxes', pose: { x: 190, y: 10, width: 120, height: 80 }, data: box(DONE_FILL, { paint: { color: '#e6550d' }, width: 2, dash: [6, 4] }) },
  label(ID.done, 'Done'),
  // The flow from Start through Work to Done, added after the boxes it follows.
  connector(ID.startToWork, ID.start, ID.work),
  connector(ID.workToDone, ID.work, ID.done),
  // The lane: a mark with a layout, which places whatever becomes its child. Its unit scope has its children shown in
  // millimeters, each 4 world units long.
  {
    id: ID.lane, parent: ID.page1, kind: 'mark', layer: 'boxes', pose: { x: 20, y: 170, width: 560, height: 120 },
    layout: LANE_LAYOUT, units: { system: METRIC_MM, scale: 4 },
    data: { role: 'lane', title: 'Lane', fill: { paint: { color: '#f2f0f7' } }, stroke: { paint: { color: '#9e9ac8' }, width: 1 } },
  },
  // On the second page, at (40, 40) in that page's frame: the same pose as Start's, drawn a page to the right.
  { id: ID.later, parent: ID.page2, kind: 'mark', layer: 'boxes', pose: { x: 40, y: 40, width: 120, height: 80 }, data: box({ color: '#fcbba1' }, { paint: { color: '#cb181d' }, width: 2 }) },
  label(ID.later, 'Later'),
];

/** A Stoat document with no pages and nothing on it but `initial`: the scene `useScene` would make. Every document
 *  Stoat makes starts here, so each has the same layers, history, grid, and registry. */
export function createBlankScene(
  initial: readonly AddNodeSpec<StoatData, StoatLayer>[] = [],
  pages?: InitialPages<StoatLayer>,
): Scene<StoatData, StoatLayer> {
  return createScene<StoatData, StoatLayer>({
    systemLayers: [{ id: 'backdrop', locked: true }, { id: 'boxes' }],
    historyLimit: HISTORY_LIMIT,
    doc: { [GRID_KEY]: FIRST_GRID },
    // --8<-- [start:diagram-registry]
    // A node's function saves as the key it is registered under here, and a load reads the key back to the function.
    // The diagram package adds its own: a connector's route and a label's place on it, among others.
    registry: withDiagramRegistry<RectPose, StoatData, StoatLayer>({ layout: { [LANE_LAYOUT_KEY]: LANE_LAYOUT } }),
    // --8<-- [end:diagram-registry]
    ...(pages ? { pages } : {}),
    initial: [...initial],
  });
}

/** A new Stoat document: a blank one with its pages, holding the backdrop and what is on the pages. */
export function createFirstScene(): Scene<StoatData, StoatLayer> {
  // The pages go on the layer their content is on. With the pasteboard on, a node may also sit on no page.
  return createBlankScene([BACKDROP_SPEC, ...CONTENT], { pages: PAGES, layer: 'boxes', pasteboard: true });
}

/** The scene Stoat opens with: the session's, when the frame has saved one, else a new document. The entry is a
 *  snapshot, loaded in place as Open loads a file's. One this build cannot read throws and leaves the new document as
 *  it was, and `readStored` keeps the entry aside under another key, where the next save does not write over it. */
export function createStoatScene(): Scene<StoatData, StoatLayer> {
  const scene = createFirstScene();
  readStored(
    SESSION.sceneKey,
    (saved) => scene.loadState(decodeSnapshot(saved) as SavedScene<StoatData, StoatLayer, RectPose>),
    () => {},
  );
  return scene;
}

/** Puts a new document in the scene's place. It is a load, as Open is, so it clears the history: New is not undone. */
export function loadFirstDocument(scene: Scene<StoatData, StoatLayer>): void {
  scene.loadState(createFirstScene().toJSON());
}
