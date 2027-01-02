import type { Animator } from '@weasel-js/animator';
import type { Contribution, PlacedPage, RectPose, Tool, ToolsApi } from '@weasel-js/core';
import type { Paint } from '@weasel-js/paint';
import type { ToolOptionValues } from '@weasel-js/routing';
import type { CanConnect } from './connect';
import type { CanReparent } from './containers/canDropInto';
import type { CanDropItem, ItemDrop } from './itemDrop';
import type { DiagramContributionOptions } from './contribution';
import type { DataEdge, DiagramRouter, DiagramSpec } from './dataTypes';
import type { DiagramLabel } from './labelTrait';
import type { LayoutFn, LayoutPlanner } from './layout';
import type { LiveLayout, UseLiveLayoutOptions } from './live';
import type { DiagramOverlay } from './overlays';
import type { ReorderChange } from './clusterReorder';
import type { DiagramEdit } from './batchedEdits';
import type { ContainerEdit, EdgeRoute, NodeMove } from './sceneSync';
import type { SequenceEdit } from './sequence/commit';
import type { Rect, View, Point as Vec2 } from '@weasel-js/geom';

/** One end of a data edge moved onto node `node`, at `port` or on its body. */
export interface ReconnectChange {
  /** The data edge's id, `edgeIdOf` of it. */
  edge: string;
  end: 'from' | 'to';
  node: string;
  port?: string;
}

/** A data edge's route as a drag or a double-click left it. */
export interface RouteChange {
  /** The data edge's id, `edgeIdOf` of it. */
  edge: string;
  /** Empty when the edge no longer has any. */
  waypoints: readonly Vec2[];
}

/** Where a drag left a data edge's label, or where Reset label returns it. */
export interface LabelMove {
  /** The data edge's id, `edgeIdOf` of it. */
  edge: string;
  /** The end label being edited, when the edit targets an end. */
  end?: 'from' | 'to';
  /** A drag's placement records where the label stood before its first drag
   *  as `draggedFrom`. Reset label reports that placement, without the record,
   *  or `null` when it inherited its default placement. */
  placement: DiagramLabel | null;
}

/** A node's box as a resize handle's drag left it: its place too, since a
 *  handle on its top or left edge moves it. */
export interface NodeResize { id: string; x: number; y: number; width: number; height: number }

/** What a delete would take: the data nodes, and every data edge that goes with them. */
export interface DeleteReport {
  nodes: readonly string[];
  edges: readonly string[];
}

/** Props for `DiagramView`. */
export interface DiagramViewProps {
  /** Every spec needs an id, which `diagramScene` gives them. A new array is
   *  reconciled into the scene the view already holds, so the view, the
   *  selection and anything moved since stay put unless the new specs change
   *  them. Pass a new `key` to start over instead. */
  specs: readonly DiagramSpec[];
  /** `'avoid'` routes every edge around the shapes, holding one router across
   *  new `specs` so each reroutes only what it disturbed. The routes derive
   *  from the specs and are never reported. */
  router?: 'avoid';
  /** `'dodge'` moves each edge label off whatever covers it, along its
   *  route or across it, after any `router` has run. Placement derives from
   *  the specs and is never reported. */
  labels?: 'dodge';
  /** Line jumps of this radius: where two edges cross, the one later in
   *  render order bows over the other in a half circle. Applied after `router` and `labels`; derived from
   *  the specs and never reported. */
  hops?: number;
  /** The view opens fitted to the diagram, and fits again when the size or a
   *  fit option changes, a layout run settles, or new specs run past what the
   *  view shows, until the user pans or zooms;
   *  from then on the view is theirs. Omit both to fill the parent, which
   *  then needs a size of its own; a resize of the parent is a size change. */
  width?: number;
  height?: number;
  /** `'multiple'` lets Cmd-click (Ctrl off macOS) add a node, cluster or edge to
   *  what is picked, or take it out, and Shift-click pick a range. Default
   *  `'single'`: every click picks one. */
  selectionMode?: 'single' | 'multiple';
  /** A participant id, a set of them, or null for none. One id under
   *  `'multiple'` agrees with a pick of several whose latest it is, so handing
   *  back what `onSelectionChange` reports as `id` leaves the rest picked. */
  selection?: string | null | readonly string[];
  /** Reports what each click leaves picked, and each change to the pick made
   *  any other way, such as a drag that picks the node it moves: its latest
   *  pick, `null` for none, and every id picked, in the order they were — a
   *  re-click on the picked node reports it again. A change pushed in through
   *  `selection` is not reported. The canvas keeps the pick even if `selection`
   *  does not follow it; only a change to `selection` is pushed in. */
  onSelectionChange?: (id: string | null, ids: readonly string[]) => void;
  /** Reports a click (not a drag) on a node's header band — its `header` row —
   *  with the node's id, after `onSelectionChange`. To collapse it, write `collapsed`. */
  onHeaderClick?: (nodeId: string) => void;
  /** Reports the node, cluster or edge the pointer comes to be over, and `null`
   *  once it is over none or leaves the canvas. An edge answers only while
   *  edges are picked (`pickEdges`). */
  onHover?: (id: string | null) => void;
  /** Whether a click or a hover can land on an edge, which is then picked
   *  like a node. Default: on when `onReconnect`, `onEditRoute`, `onDelete`,
   *  `onEditLabel` or `onMoveLabel` is set.
   *
   *  A function answers for one edge by its id (`edgeIdOf`), and an edge it
   *  refuses is never picked, so no handle or Delete reaches it. Keep it steady
   *  between renders: a new one goes over the specs again. */
  pickEdges?: boolean | ((edge: string) => boolean);
  /** DOM held against nodes, clusters and edges, kept in place through pans,
   *  zooms, resizes and layout runs. The view's box is their containing
   *  block; their content takes the pointer, and the canvas beneath does not
   *  see it. */
  overlays?: readonly DiagramOverlay[];
  /** Set to let nodes be dragged. Reports every node a drag or a layout run
   *  moved, and every edge whose route or ports a layout run rewrote or a move
   *  carried. Store each move as the data node's `at` with `pinned: true`, and
   *  each route as `EdgeRoute` says, the data edge's `routed` and `routedPorts`,
   *  or its `waypoints` where the route is `authored`, or the next
   *  `diagramScene` lays them out again (`applyDiagramEdit` does all of it). */
  onMove?: (moves: readonly NodeMove[], routes: readonly EdgeRoute[]) => void;
  /** Hears what `onMove` and `onEditContainer` hear, one gesture or layout
   *  run at a time: a container dragged with its members, or a lane resized
   *  with the shapes it shifts, is one edit rather than several reports, so a
   *  host can keep it as one undo entry. It arrives once the gesture is done
   *  reporting, a microtask after the last of them. Setting it turns on what
   *  setting both of those does. */
  onEdit?: (edit: DiagramEdit) => void;
  /** Set to give a selected node resize handles. The box resizes live while
   *  a handle is dragged; on release the new box is reported and the view
   *  draws it only once the specs do. Store it as the data node's `width`,
   *  `height`, and `at` with `pinned: true`; the size is a minimum, so a box
   *  dragged smaller than its rows grows back to them. */
  onResize?: (resizes: readonly NodeResize[]) => void;
  /** Ports are grabbable when this is set, unless `ports` says otherwise. Dragging one port onto another reports the
   *  edge it describes and draws nothing; add it to the data to keep it. An
   *  end on a shape's body (`connectBodies`) has no port field. */
  onConnect?: (edge: DataEdge) => void;
  /** Set to let a selected edge's ends be dragged onto another port, or with
   *  `connectBodies` onto a shape's body. Reports the move and draws nothing; change the data edge to keep it. */
  onReconnect?: (change: ReconnectChange) => void;
  /** Set to give a selected edge handles along its route: drag one to move or
   *  insert a waypoint, or slide an orthogonal segment; double-click one to
   *  remove it. Reports the edge's new waypoints and draws nothing; store them
   *  as the data edge's `waypoints` and clear its `routed`. */
  onEditRoute?: (change: RouteChange) => void;
  /** Set to let Delete and Backspace remove the selection. Reports the
   *  selected data nodes (a selected cluster, not its members; a selected
   *  container, pool, or lane with everything inside it) and every edge
   *  selected or ending on one of them, and removes nothing. */
  onDelete?: (removed: DeleteReport) => void;
  /** Set to let a member of a cluster marked `reorder` be dragged along that
   *  axis among its siblings, or the selected one stepped with Alt and an
   *  arrow key. Reports the members' new order and moves nothing: write it to
   *  the cluster's `members`, which layered layout keeps. A container's member
   *  dragged out of the container's box becomes a move, as `onMove` reports
   *  one, and lands wherever it is dropped. */
  onReorder?: (change: ReorderChange) => void;
  /** Set to report a double-click on an edge, for its label to be edited: its
   *  `endLabels` entry at `end` when the double-click landed on an end label,
   *  else its middle label. */
  onEditLabel?: (edge: string, end?: 'from' | 'to') => void;
  /** Set to edit the sequences `sequenceSpecs` drew: drag a message, note, or fragment to another row, a head
   *  to another column, a message end to another lifeline, double-click text to edit it in place, click a part
   *  to select it, and press Delete to remove it. Reports each edit as the sequence's new data and draws
   *  nothing: rebuild its specs from it. `useSequenceTools`, passed as `tools`, adds to a sequence. */
  onEditSequence?: (edit: SequenceEdit) => void;
  /** Set to let an edge's label be dragged along and beside it, and to enable
   *  Reset label for the selected edge whose label a drag moved. Reports the
   *  placement and draws nothing; store it, `draggedFrom` and all, as the data
   *  edge's `labelPlacement`, or `endLabelPlacements[end]` when `end` is given.
   *  Delete the corresponding override for `null`. Reset label is
   *  offered for a placement with a `draggedFrom`, and reports the one it holds. */
  onMoveLabel?: (change: LabelMove) => void;
  /** Set to edit `DiagramData` containers and pools: drag a lane's boundary,
   *  click a pool's add-lane button, drag a lane by its header to reorder,
   *  move or resize a region, double-click a header, or run Release members.
   *  Each is reported and nothing is kept until the specs follow. A region's
   *  move also reports what it carried to `onMove`, and a lane resize the
   *  members of the lanes it shifts. Store a `box` edit as the container's
   *  `box` with `pinned: true`. */
  onEditContainer?: (edit: ContainerEdit) => void;
  /** Whether a connect or a reconnect may end on a shape's body, away from
   *  its ports. Default false. */
  connectBodies?: boolean;
  /** Contributions to install after the view's own: a tool's bindings, a key. */
  ambient?: readonly Contribution[];
  /** Tools the user can pick beside select, keyed by id, as `<SceneCanvas tools>` takes them: `useSequenceTools`'s, say. */
  tools?: Record<string, Tool>;
  /** Called with the canvas's tools, for a palette to pick them from. */
  onToolsCreated?: (tools: ToolsApi) => void;
  /** Where the tools' options are kept (the `toolOptionValues` dep): what the sequence tools add, say, which a
   *  host's options row writes. Default: values the canvas holds in memory. */
  toolOptionValues?: ToolOptionValues;
  /** Whether ports are drawn. `'connect'` draws them and lets one be dragged
   *  onto another; `'show'` only draws them. Default: `'connect'` when
   *  `onConnect` is set, else `'none'`. */
  ports?: 'connect' | 'show' | 'none';
  /** Whether the canvas's keyboard shortcuts — held Space to pan among them —
   *  run. They listen page-wide, so a view-only diagram beside other UI would
   *  claim keys meant for the page. Default: on when any callback that edits
   *  is set. */
  enableKeybindings?: boolean;
  /** Which ports may be joined. Default: a port may not join itself, and two
   *  typed ports must share a type. A refusal (`{ refuse }`) draws the port
   *  refused with its reason beside the pointer; a connect or reconnect
   *  released there reports nothing. */
  canConnect?: CanConnect;
  /** Whether a drag may move nodes into a container or lane they are not in,
   *  asked only of a move the diagram's own rules allow (a pool takes lanes, a
   *  container takes shapes and containers). `false` passes the container
   *  over, as if the drop were not on it; a refusal draws it refused with
   *  its reason beside the pointer, and a release there moves nothing. */
  canReparent?: CanReparent;
  /** Set to take items carried in from outside the canvas, from an element
   *  made a source with `dragItemProps(item)`. While one is over the canvas,
   *  the shape or container it would land on is outlined, and in a container
   *  marked `reorder`, a bar marks its place. Reports the item, what it was
   *  dropped on, the container that would hold it, and its index among that
   *  container's members; adds nothing. */
  onDropItem?: (drop: ItemDrop) => void;
  /** Whether a carried item may land where it is over. A refusal draws the
   *  target refused with its reason beside the pointer, and a release there
   *  reports nothing. Default: everywhere. */
  canDropItem?: CanDropItem;
  /** How ports look and answer the pointer, and the router a connect's
   *  preview draws with, which the edge `onConnect` reports names. Unset, the
   *  preview draws `'bezier'`, the router an edge naming none is drawn with,
   *  and the report names none. With `showsPort`, pass the `edgeDerivePath` built over it here and to
   *  `diagramScene`, so a body end is drawn to the port its preview showed. */
  portOptions?: Pick<
    DiagramContributionOptions<RectPose>,
    'fill' | 'stroke' | 'shape' | 'sizePx' | 'hitRadiusPx' | 'cursor' | 'shows' | 'showsPort' | 'snapRadius'
    | 'edgeDerivePath'
  > & { router?: DiagramRouter };
  /** How a layout run from {@link DiagramViewApi.layout} behaves: its forces,
   *  how many frames an eased layout takes, its easing, and `onError`, which
   *  hears a `LayoutPlanner` that failed to answer. */
  live?: Omit<UseLiveLayoutOptions<RectPose>, 'scene' | 'source' | 'algorithm'>;
  /** The smallest scale the fit may use. Unset, the whole diagram fits
   *  however small that makes it; set, it stops here and the rest is a pan away. Above 1, it raises
   *  `maxScale`'s default with it. */
  minScale?: number;
  /** The largest scale the fit may use, over `minScale` where they disagree.
   *  Default the larger of 1 and `minScale`, so a small diagram opens at its
   *  own size rather than blown up. */
  maxScale?: number;
  /** Which part of a diagram too big for the box it opens on: its middle
   *  (default) or its top-left, where a layered flow begins. */
  anchor?: 'center' | 'start';
  /** Space kept clear around the diagram by the fit, in CSS pixels.
   *  Default 16. */
  fitPadding?: number;
  /** Keep the view on the diagram: panning and zooming stop where the view would show more than
   *  the diagram and `fitPadding` world units around it, and a view showing more than all of it
   *  centers it. Unset, the plane pans without end. */
  bounded?: boolean;
  /** When new specs refit a view still on its last fit: only once they run past what it shows
   *  (`'overflow'`, the default), or on every change (`'always'`), so the diagram stays fitted
   *  as it grows and shrinks. A view panned or zoomed off its fit is never refitted. */
  refit?: 'overflow' | 'always';
  /** What the canvas paints behind the diagram. Unset, it is transparent. */
  background?: Paint;
  /** Repaints the canvas on its frames and paints its overrides, as `<SceneCanvas animator>`:
   *  an edge's trim animates through `animator.trimOverrides` by its scene node id (`edgeIdOf`). */
  animator?: Animator;
  /** Sheets painted under the diagram, one filled rect per page; `diagramPages(data)`
   *  places them. The default fit takes in every page. */
  pages?: { placed: readonly PlacedPage[]; fill: string };
  /** The view, controlled. Set it and the fit is skipped; pair it
   *  with `onViewChange` or panning does nothing. */
  view?: View;
  /** Every view change, from a pan, a zoom or a refit. */
  onViewChange?: (view: View) => void;
  /** A class for the box around the canvas. */
  className?: string;
}

/** What a `ref` on `DiagramView` holds. */
export interface DiagramViewApi {
  /** Lay the diagram out again from where its nodes stand, animated. `'force'`
   *  (default) relaxes until it settles; any other layout eases to its answer.
   *  A `LayoutPlanner` is handed the diagram's graph and eased to once it
   *  answers; a drag, an edit or another `layout` call before then drops the
   *  answer. What moved is reported to `onMove` once the run settles. */
  layout(algorithm?: DiagramLayout): void;
  /** Fit the diagram into the view as it stands now, even after the user has
   *  panned or zoomed; later fits follow it again until they do. */
  fit(): void;
  /** The run `layout` started: stop it where it stands, or cancel it. */
  live: LiveLayout;
  /** The world point under a client point: where a drop from outside the canvas lands. `null` before the
   *  canvas mounts or after it unmounts. */
  worldAt(clientX: number, clientY: number): Vec2 | null;
  /** The world rect the canvas shows, or `null` before it has a size. */
  visible(): Rect | null;
  /** Where a node, cluster or edge is drawn, in client coordinates — for an
   *  edge, an empty rect at the midpoint along its route. `null` for an id the
   *  diagram does not hold, or before the canvas mounts. Read it again from
   *  {@link subscribeFrame}, after every paint. */
  rectOf(id: string): Rect | null;
  /** Run `fn` after every paint: a pan, a zoom, a layout frame, a change of
   *  specs. Returns an unsubscribe; a call before the canvas mounts returns one
   *  and never runs `fn`. */
  subscribeFrame(fn: () => void): () => void;
}

/** What {@link DiagramViewApi.layout} runs. */
export type DiagramLayout = 'layered' | 'tree' | 'force' | 'chain' | LayoutFn | LayoutPlanner;
