/**
 * The plain data `diagramScene` reads, and the options and styles it takes.
 */
import type { AddNodeSpec, Page, PageLayoutOptions, PoseComposition, RectPose } from '@weasel-js/core';
import type { MarkerRef, Stroke, StrokeTrim } from '@weasel-js/paint';
import type { BodySpec, MeasureRowText, Row } from './body';
import type { edgeDerivePath } from './edge';
import type { DiagramEdge } from './edgeTrait';
import type { DiagramAnchor } from './clusterBox';
import type { DiagramLabel } from './labelTrait';
import type { LayoutFn, LayoutOptions, LayoutPorts } from './layout';
import type { DataMark, DiagramMark } from './marks';
import type { OffPageTag } from './offPage/trait';
import type { Outline } from './outline';
import type { DiagramTextStyle } from './rowStyle';
import type { DiagramTheme } from './theme/types';
import type { DiagramNode, PortSpec } from './types';
import type { Rect, Point as Vec2 } from '@weasel-js/geom';

/** One node of a {@link DiagramData}: its rows of text, and optionally its outline, ports, size, and starting place. */
export interface DataNode {
  id: string;
  /** Shorthand for one `label` row per line. Ignored when `rows` is given. */
  lines?: readonly string[];
  rows?: readonly Row[];
  /** Default `DiagramSceneOptions.outline`, which defaults to `'rect'`. */
  outline?: Outline;
  /** Perimeter ports, replacing the four compass midpoints. */
  ports?: readonly PortSpec[];
  /** Labels for the perimeter ports by id, drawn outside the box beside each. */
  portLabels?: Readonly<Record<string, string>>;
  /** Layout leaves this node at `at`. */
  pinned?: boolean;
  /** Where the node starts, before layout. Unset, nodes start on the
   *  diagonal in source order, which is what within-rank order is seeded
   *  from. */
  at?: Vec2;
  /** The smallest the box may be. Its content grows it past this. */
  width?: number;
  height?: number;
  /** Default `DiagramSceneOptions.padding`. */
  padding?: number;
  /** Default `DiagramSceneOptions.gap`. */
  gap?: number;
  /** Default `DiagramSceneOptions.verticalAlign`. */
  verticalAlign?: BodySpec['verticalAlign'];
  /** Drawn as its `header` row alone, the box just the band. Ignored when the first row is not a header. */
  collapsed?: boolean;
  /** Drawn over the box besides its rows: shapes in a unit square stretched
   *  over it, and text pinned to a point on it. */
  marks?: readonly DataMark[];
  /** The theme role it is drawn in, under `DiagramSceneOptions.theme`. Kept on its trait. */
  style?: string;
  /** Colors of its own, over its role's. Each one set is listed in the trait's `ownStyle`, so a
   *  theme change leaves it. */
  colors?: Partial<NodeStyle>;
}

/** One edge of a {@link DiagramData}, between two nodes or clusters by id. */
export interface DataEdge {
  /** The scene node id this edge gets, for an editor that must find it again
   *  after its ends, ports, label or end labels change. Unset,
   *  {@link edgeIdOf} derives one from those. */
  id?: string;
  /** A node's id, or a cluster's: an edge naming a cluster meets its box. */
  from: string;
  to: string;
  /** The port to leave from or arrive at. Unset, the end facing the other
   *  node most directly. */
  fromPort?: string;
  toPort?: string;
  label?: string;
  /** Text at either end, beside where the edge leaves `from` and meets `to`: a
   *  multiplicity, a role. Drawn as labels at `'start'` and `'end'`
   *  (`END_LABEL_PLACEMENT`), with ids from `endLabelIdOf`. */
  endLabels?: { from?: string; to?: string };
  /** Placement overrides for the source and destination labels. */
  endLabelPlacements?: { from?: DiagramLabel; to?: DiagramLabel };
  /** Where along the edge the label sits. Unset or at `'mid'`, under
   *  `layered` the label sits in the room layout leaves it beside its wire,
   *  at this placement's offset, else `DiagramSceneOptions.labelPlacement`'s;
   *  otherwise at the placement. */
  labelPlacement?: DiagramLabel;
  /** Default `DiagramSceneOptions.router`. */
  router?: DiagramRouter;
  /** World points the route passes through. Layout does not move them. */
  waypoints?: readonly Vec2[];
  /** A route a layout run wrote, as `DiagramView`'s `onMove` reports it without `authored`: drawn
   *  until layout runs again, which may replace it. nonempty `waypoints` wins, so storing one clears the other. */
  routed?: readonly Vec2[];
  /** Ports a layout run named, as `onMove` reports them: used like `routed`,
   *  and not part of the edge's id. `fromPort` and `toPort` win. */
  routedPorts?: LayoutPorts;
  /** The theme role it is drawn in, under `DiagramSceneOptions.theme`: that role's stroke. Kept on its trait. */
  style?: string;
  /** Its own {@link EdgeStyle} fields over the theme's: stroke color and width, dash, trim, markers
   *  and label color. `stroke` and `label` are listed in the trait's `ownStyle` (as `stroke` and
   *  `text`), and the rest in its `ownLine`, so a theme change leaves each one set. */
  colors?: Partial<EdgeStyle>;
}

/** A text row of a cluster's heading: a node's `label` or `field` row, without the parts that
 *  only a node's body reads. */
export type ClusterRow =
  | Omit<Extract<Row, { kind: 'label' }>, 'id'>
  | Omit<Extract<Row, { kind: 'field' }>, 'id' | 'room'>;

/** A box drawn around some nodes, which layout keeps together. */
export interface DataCluster {
  /** Shares one namespace with node ids. */
  id: string;
  /** Node ids, and the ids of clusters nested in this one. A node or cluster a
   *  later cluster also names stays in this one; an id that is neither is
   *  ignored, and so is one that would put a cluster inside itself. */
  members: readonly string[];
  /** Drawn inside the box, above its members. */
  label?: string;
  /** Lines under the label, above the members, in the label's face unless a row sets its own: a
   *  group's parameters as `field` rows, say. Each is drawn as `<cluster id>/row:<i>`. */
  rows?: readonly ClusterRow[];
  /** Between the box and its members, and around the label. Default
   *  `DiagramSceneOptions.clusterPadding`. */
  padding?: number;
  /** The axis its members can be dragged along to change their order, in a
   *  `DiagramView` given `onReorder`. A member that is a cluster carries
   *  everything inside it. */
  reorder?: 'x' | 'y';
}

/** A diagram as plain data, the input to `diagramScene`. */
export interface DiagramData {
  nodes: readonly DataNode[];
  edges: readonly DataEdge[];
  /** A cluster may be a member of another. `layered`, `tree`, `force`, and `chain`
   *  keep each cluster's members together; `'none'` ignores clusters but still
   *  draws them. */
  clusters?: readonly DataCluster[];
  /** Containers and pools: regions drawn as scene containers that hold their
   *  members, which a `DiagramView` drags shapes into and out of. */
  containers?: readonly DataContainer[];
  /** The sheets the diagram is drawn on, in world space as `layoutPages` places them; a node
   *  belongs to the page its box overlaps most (`pageOfBounds`). A connector whose ends belong
   *  to different pages is split into two stubs, each with an off-page tag. A node in the gap
   *  between pages belongs to none, and its connectors stay whole. */
  pages?: readonly Page[];
  /** How `pages` are laid out in world space. */
  pageLayout?: PageLayoutOptions;
}

/** What a container and a pool both have. Its id shares one namespace with node, cluster, and lane ids. */
export interface DataRegionFields {
  id: string;
  /** Its title, drawn in its header. */
  label?: string;
  /** Where it stands and how big it is, in world units. A pool's size along
   *  its stack is shared by the lanes that give no `size`. */
  box?: Rect;
  /** The size layout gave the box, where nobody set one. While `box` has this size, it is layout's and not the
   *  author's, which an export that cannot hold a size says nothing of. */
  laidOut?: { width: number; height: number };
  /** Layout leaves its box where it is. */
  pinned?: boolean;
  /** The theme role it is drawn in. Unset, a container takes the theme's
   *  `container` style, a pool its `lane.header`. */
  style?: string;
  /** Colors of its own, over its style's, listed in its trait's `ownStyle` as a node's are. */
  colors?: Partial<NodeStyle>;
}

/** A plain container: a region holding nodes and containers directly. */
export interface DataPlainContainer extends DataRegionFields {
  role: 'container';
  /** Its direct members: node ids and container ids. A member
   *  already claimed by an earlier container, a pool, an unknown id, and one
   *  that would put a container inside itself are ignored; an unknown id
   *  warns in development. */
  members?: readonly string[];
  /** Lets its members be dragged along this axis among each other
   *  with `onReorder`, which hears the container and its members in their
   *  new order, as a cluster's do. Nothing moves until the members do: write
   *  the order to `members`, and place them by it. */
  reorder?: 'x' | 'y';
  /** A pool's alone. */
  lanes?: never;
  /** A pool's alone: a container's members stack along y. */
  axis?: never;
}

/** A pool: a region whose lanes hold its members. */
export interface DataPool extends DataRegionFields {
  role: 'pool';
  /** Its lanes, in the order they stack. */
  lanes?: readonly DataLane[];
  /** The axis it stacks its lanes along: `'y'` for rows. Default `'y'`. */
  axis?: 'x' | 'y';
  /** A container's alone: a pool's members are its lanes'. */
  members?: never;
  /** A container's alone. */
  reorder?: never;
}

/**
 * A container or a pool, drawn as a region that holds its members.
 *
 * With a `box` it is laid out as one node of that size, and its members ride
 * along with it: a member with no `at` is seeded inside its body, in rows.
 * With none, a container is laid out as a cluster and its box fits its members.
 * A pool always has a box, {@link DEFAULT_POOL_ACROSS} across and
 * {@link DEFAULT_LANE_SIZE} along per lane when none is given. An edge with
 * an end inside a boxed region ranks against the outermost one holding it.
 * Data that arrives untyped and gives a region the other role's fields warns
 * of them in development; they are ignored.
 */
export type DataContainer = DataPlainContainer | DataPool;

/** One lane of a pool. Its id shares the node id namespace. */
export interface DataLane {
  id: string;
  label?: string;
  /** Its depth along the pool's stack, in world units. */
  size?: number;
  /** The `size` layout gave it, where nobody set one, as `DataContainer.laidOut`. */
  laidOut?: number;
  /** Node ids and container ids, claimed as a container's are. */
  members?: readonly string[];
  /** Colors of its own, as a container's. A lane draws no fill. */
  colors?: Partial<NodeStyle>;
}

/** A pool's size across its stack when it gives no box. */
export const DEFAULT_POOL_ACROSS = 600;
/** A lane's size along its pool's stack when neither it nor the pool's box gives one. */
export const DEFAULT_LANE_SIZE = 120;

/** The colors and outline a node is drawn with. */
export interface NodeStyle {
  fill: string;
  stroke: string;
  text: string;
  strokeWidth?: number;
  dash?: number[];
  /** A header row's band. Default `stroke`. */
  header?: string;
  /** A header row's text. Default `fill`. */
  headerText?: string;
}

/** What a node is drawn with when nothing says otherwise. */
export const DEFAULT_NODE_STYLE: NodeStyle = { fill: '#16222c', stroke: '#7ba7c7', text: '#dbe7f2' };
/** A node's or region's outline width when its style gives none. */
export const NODE_STROKE_WIDTH = 2;
/** A lane's outline width, which its style does not change. */
export const LANE_STROKE_WIDTH = 1;
/** An edge's stroke width when its style gives none. */
export const EDGE_STROKE_WIDTH = 1.5;

/** Which kind of box an outline is drawn on: a shape's body, a cluster, a container or pool, or a lane. */
export type OutlineKind = 'body' | 'cluster' | 'region' | 'lane';

/** The width and dash a box of `kind` is outlined with in `style`. A lane is always
 *  {@link LANE_STROKE_WIDTH} wide and a container or pool undashed, whatever the style says. */
export function outlineOf(style: NodeStyle, kind: OutlineKind): { width: number; dash?: number[] } {
  if (kind === 'lane') return { width: LANE_STROKE_WIDTH };
  const width = style.strokeWidth ?? (kind === 'cluster' ? 1 : NODE_STROKE_WIDTH);
  return kind !== 'region' && style.dash ? { width, dash: style.dash } : { width };
}

/** How an edge is drawn: its stroke's color, width, dash and trim, its markers, and its label color. */
export interface EdgeStyle {
  stroke: string;
  width?: number;
  dash?: number[];
  /** `null` for none. Default none. */
  markerStart?: MarkerRef | null;
  /** `null` for none. Default `'arrow'`. */
  markerEnd?: MarkerRef | null;
  /** Default `stroke`. */
  label?: string;
  /** The stretch of the route drawn, in pen order from the `from` end; the heads ride its ends.
   *  Default the whole route. */
  trim?: StrokeTrim;
}

/** How an edge is drawn between its ends. */
export type DiagramRouter = 'straight' | 'bezier' | 'orthogonal' | 'avoid';
/** The `data` of a scene node `diagramScene` makes: its diagram role, and what it paints. */
export interface DiagramSceneData {
  /** Marks the text child that titles its parent region. */
  regionTitle?: true;
  diagram?: DiagramNode | DiagramEdge | { label: DiagramLabel } | { anchor: DiagramAnchor; ownStyle?: readonly 'text'[] } | { mark: DiagramMark; ownStyle?: readonly ('fill' | 'stroke')[] } | { offPageTag: OffPageTag };
  fill?: { paint: { color: string; opacity?: number } };
  stroke?: Stroke;
  /** A body's header band, when it is not drawn in the stroke's paint. */
  headerFill?: { paint: { color: string } };
  text?: string;
  style?: DiagramTextStyle;
  /** The text face fields named by this row or mark. */
  ownFont?: readonly 'family'[];
  /** The theme's own size when `style.fontSize` was last set against it: its label size on a connector's label or
   *  an off-page tag, its font size on any other text. A theme change moves the text by the step from it. A container's,
   *  pool's, or lane's title has one size in every theme, and records none. */
  themeFontSize?: number;
  verticalAlign?: 'top' | 'center' | 'bottom';
  /** What a slot is filled with: an image the kit's image painter draws. */
  image?: { src: string; opacity?: number; previous?: string };
  /** A body's text row or drawn slot: its place among the body's rows (see `DiagramNode.body`). */
  bodyRow?: number;
  /** On a header's `aside` text, which shares its title's `bodyRow`. */
  bodyAside?: true;
  /** A body's `field` row, or a cluster's: the label its `text` starts with, as `"label: value"`. */
  bodyField?: string;
  /** On a port label of a body: the id of the port it names, which it moves with when the body is resized. */
  bodyPort?: string;
  /** An off-page tag's box, behind its text, and the room between them. */
  background?: { paint: { color: string } };
  padding?: number;
}

/** A scene node spec, as `diagramScene` returns them. */
export type DiagramSpec<TLayer extends string = 'main'> = AddNodeSpec<DiagramSceneData, TLayer, RectPose>;

/** How `diagramScene` lays out, routes, and styles a {@link DiagramData}. */
export interface DiagramSceneOptions<TLayer extends string = 'main'> {
  /** The layer every spec goes on. Default `'main'`. */
  layer?: TLayer;
  /** A layout by name, or any `LayoutFn`. Default `'layered'`. `'none'`
   *  leaves every node at its `at`. */
  layout?: 'layered' | 'tree' | 'force' | 'chain' | 'radial' | 'grid' | 'none' | LayoutFn;
  /** Merged over `{ order: 'barycenter' }`. */
  layoutOptions?: LayoutOptions;
  /** Default `'bezier'`. */
  router?: DiagramRouter;
  /** The `derivePath` every edge is drawn with. Default `EDGE_DERIVE_PATH`, which routes over all of a shape's
   *  ports with the shipped routers. A host whose connect reads its own `showsPort`, `read` or `routers` passes the
   *  `edgeDerivePath(...)` built over them here and to the connect, registered in its scene's registry, so a body
   *  end is drawn to the port its preview showed. */
  edgeDerivePath?: ReturnType<typeof edgeDerivePath<RectPose>>;
  /** The text style rows fall back on. Default 12px sans-serif. */
  font?: { fontFamily: string; fontSize: number };
  /** Measures one run of text. Default an estimate from character count, so
   *  layout needs no canvas; pass `canvasMeasure(ctx)` for real widths. */
  measure?: MeasureRowText;
  /** Default `'rect'`. */
  outline?: Outline;
  /** Between a box's outline and its rows. Default 8. */
  padding?: number;
  /** Between adjacent rows. Default 4. */
  gap?: number;
  /** Where a box's rows sit when it is taller than they need. Default `'center'`. */
  verticalAlign?: BodySpec['verticalAlign'];
  /** The narrowest a box may be. Default 64. */
  minWidth?: number;
  /** Where edge labels sit. Default `{ at: 'mid', offset: 9 }`. */
  labelPlacement?: DiagramLabel;
  /** A node's look; `undefined` keeps the theme's, else {@link DEFAULT_NODE_STYLE}. */
  nodeStyle?: (node: DataNode) => NodeStyle | undefined;
  /** Default 12. */
  clusterPadding?: number;
  /** A cluster's box and label. `text` colors the label. `undefined` keeps the theme's
   *  container, else `DEFAULT_CLUSTER_STYLE`. */
  clusterStyle?: (cluster: DataCluster) => NodeStyle | undefined;
  /** An edge's look; `undefined` keeps the theme's, else `DEFAULT_EDGE_STYLE`. */
  edgeStyle?: (edge: DataEdge) => EdgeStyle | undefined;
  /** Styles nodes by their `style` role, and edges, clusters and text by the theme, where the
   *  functions above leave them; and its face is the default `font`. */
  theme?: DiagramTheme;
  /** How the scene the specs go into folds a child's pose into its container's: each
   *  spec's pose is stored in its container's frame under it. Default
   *  `RIGID_POSE_COMPOSITION`, a scene's own default. */
  composition?: PoseComposition<RectPose>;
}
