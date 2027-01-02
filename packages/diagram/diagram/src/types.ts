import type { Point as Vec2 } from '@weasel-js/geom';
import type { ClusterInset } from './cluster';
import type { Outline } from './outline';
import type { DiagramContainer } from './containers/trait';
import type { BandField, FontField, LineField, StyleField } from './theme/styleField';
import type { Row } from './body';

/**
 * Where a port sits on its node, in **normalized bounds coordinates**:
 * `(0, 0)` is the top-left corner of the node's AABB and `(1, 1)` the
 * bottom-right. `COMPASS` names the eight positions almost everything wants.
 *
 * Normalized rather than absolute because a node's size is authored data that
 * resize, align and distribute all write — a port fixed at an offset would
 * drift off the shape the first time one of them ran.
 */
export interface PortAnchor {
  u: number;
  v: number;
}

/** One more place a port may sit, and optionally the direction it faces there. */
export interface PortSite extends PortAnchor {
  normal?: Vec2 | null;
}

/** One attachment point declared on a node. */
export interface PortSpec {
  /** Unique within the node. Edges name this, so it outlives a re-layout. */
  id: string;
  at: PortAnchor;
  /** Other places the port may sit. An edge meeting the port takes whichever
   *  of `at` and these faces the edge's next point most directly, so a
   *  diamond's second exit can leave by its top or its bottom vertex, toward
   *  wherever its wire goes. Everything else that shows a port where it is —
   *  the connect affordance, `portsOf` — reads `at`. A site faces away from
   *  the node's center unless it gives a `normal` of its own. */
  sites?: readonly PortSite[];
  /** Consulted by a connect gesture's validity predicate. Uninterpreted here. */
  type?: string;
  /** What the port is for, drawn beside it outside the node: beside the
   *  wire rather than across it. A built body draws it and keeps it in its
   *  `margin`; any other participant gets it on its resolved `Port`. */
  label?: string;
  /** The direction an edge leaves along, overriding the one the anchor
   *  implies. `null` means "no preferred direction" — a router goes straight
   *  at it. Applies at `at`; each of `sites` says its own. */
  normal?: Vec2 | null;
  /** On a port a built body's `ports` row carries: its slot in that row. Such a port keeps its row's
   *  height and meets the outline straight across from it, where any other is cast from the center. */
  row?: PortRow;
}

/** The place of a {@link PortSpec} in a `ports` row: the row's own place in the body, and the port's slot of the
 *  equal ones the row is cut into, from the top. */
export interface PortRow {
  index: number;
  slot: number;
  slots: number;
}

/**
 * The trait that makes an existing scene node a diagram participant.
 *
 * Attached to a node's `data`, not a node kind the plugin mints: a text block,
 * an image, a path, a group or a plain rect all take part by carrying this,
 * and nothing has to be authored through this package to be connectable.
 */
export interface DiagramNode {
  /** Defaults to {@link DEFAULT_PORTS} — the four edge midpoints of the
   *  node's own bounds, which every node has. */
  ports?: readonly PortSpec[];
  /** Layout must not move this node. */
  pinned?: boolean;
  /** What the node is *drawn* as. Present on a built body; absent on a
   *  participant that already had a look of its own — a text block, an image,
   *  a path — which keeps whatever painter it already matched. */
  outline?: Outline;
  /** Whether the node holds rows, which its `outline` may leave room for (`OutlineContext.labeled`). A built body with
   *  any says so; unset, it is whether `header`, `body`, or `fixed` records one. */
  labeled?: boolean;
  /** Present on a cluster's box: a node drawn around the participants it
   *  depends on, which layout keeps together and leaves room for. The box
   *  itself is never laid out — it derives its pose from its members — but an
   *  edge can attach to it like any participant. */
  cluster?: DiagramCluster;
  /** Present on a container, a pool, or a lane: a `GroupNode` holding
   *  members (`containers/trait.ts`). */
  container?: DiagramContainer;
  /** How far past its bounds something drawn with it reaches, on each side —
   *  a built body's port labels. Layout keeps neighbors that far off too. */
  margin?: ClusterInset;
  /** The theme role it is drawn in. Unset, the theme's default role. */
  style?: string;
  /** The colors the author set by hand, which a theme leaves as they are. */
  ownStyle?: readonly StyleField[];
  /** The parts of its text face the author set by hand, which a theme leaves as they are. */
  ownFont?: readonly FontField[];
  /** The parts of its outline the author set by hand, which a theme leaves as they are. */
  ownLine?: readonly LineField[];
  /** The header colors the author set by hand, which a theme leaves as they are. */
  ownBand?: readonly BandField[];
  /** On a built body whose rows are all text or dividers: how it stacks them, so it can be laid out
   *  again when their text changes size. Each row's text node carries its place as `bodyRow`. */
  body?: BodyLayout;
  /** How any other built body stacks its rows, including those that hold no text. */
  fixed?: FixedBody;
  /** On a built body whose first row is a `header`: the band across its top, flush with its
   *  bounds, which the outline painter fills. */
  header?: HeaderBand;
  /** On a collapsed body (`DataNode.collapsed`): the rows below its header it leaves undrawn, so it can be read back whole. */
  folded?: readonly Row[];
  /** Authored text color, including when the body has no visible row to paint it in. */
  textColor?: string;
  /** Authored text size. */
  textSize?: number;
}

/** A header row's band: its height, and where its text's line box sits, from the band's top. */
export interface HeaderBand {
  height: number;
  text: { y: number; height: number };
  /** Its `aside`'s measured width, and where its line box sits, from the band's top. A band saved
   *  before `y` and `height` were recorded has its aside on the title's line. */
  aside?: { width: number; y?: number; height?: number };
}

/** How a built body stacks its rows: the `BodySpec` fields its layout reads, and how many rows. */
export interface BodyLayout {
  padding: number;
  gap: number;
  verticalAlign: 'top' | 'center' | 'bottom';
  rows: number;
  /** Each row's height as last laid out, so the rows can be stacked again at a new size without
   *  measuring. Absent on a body saved before it was recorded. */
  heights?: readonly number[];
  /** The divider rows, by place. The outline painter draws their rules. */
  dividers?: readonly BodyDivider[];
  /** The `field` rows given a `room`, by place, so one is measured again with the room it was built with. */
  rooms?: readonly BodyRoom[];
}

/** How a body with a `ports` or `slot` row, or with port labels outside it, was stacked, and its rows that hold no text. */
export interface FixedBody {
  padding: number;
  gap: number;
  verticalAlign: 'top' | 'center' | 'bottom';
  /** The ports, slot and divider rows, by place. */
  rows: readonly { index: number; row: Extract<Row, { kind: 'ports' | 'slot' | 'divider' }> }[];
  rooms?: readonly BodyRoom[];
  /** Every row's height as built, text rows included, so the rows can be stacked again at a new size without
   *  measuring. Absent on a body saved before it was recorded, whose rows stay where they were. */
  heights?: readonly number[];
}

/** A field row's `room` in a {@link BodyLayout}, by its place among the rows. */
export interface BodyRoom {
  index: number;
  room: string;
}

/** A divider row of a {@link BodyLayout}: its place among the rows, and its `inset`. */
export interface BodyDivider {
  index: number;
  inset?: number;
}

/** The cluster half of a {@link DiagramNode}. */
export interface DiagramCluster {
  /** Room the box keeps around its members, in world units: one number for
   *  every side, or per side. Default 12 on each. */
  inset?: number | Partial<ClusterInset>;
  /** The narrowest the box may be, in world units, as room for its label.
   *  A box its members leave narrower grows evenly on both sides. */
  minWidth?: number;
  /** The axis its members can be dragged along to change their order. */
  reorder?: 'x' | 'y';
}

/** A port resolved against a node's current pose: where it is on the
 *  diagram's plane, and which way an edge leaves it. `P` is the point type,
 *  a plane point unless a router is working in some other space. */
export interface Port<P = Vec2> {
  id: string;
  /** The node this port belongs to. */
  nodeId: string;
  /** The point an edge attaches to. */
  point: P;
  /** Unit vector pointing away from the node, or `null` when the port
   *  declared no direction. Rotated with the node. */
  normal: P | null;
  type?: string;
  label?: string;
}
