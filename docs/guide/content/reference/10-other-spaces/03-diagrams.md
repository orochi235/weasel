---
packages: [diagram, diagram-elk]
---

# 10.3 Diagrams

A **diagram** in weasel is not a second document kept beside the scene. Its parts are scene nodes: a
**participant** is any node carrying the `DiagramNode` trait under `data.diagram`, an **edge** is a leaf node
whose path derives from the two participants it depends on, and a built **body** (a flowchart box) is a container
node with one ordinary text node per row. Selection, hit-testing, hover, styling, z-order, SVG export, undo, and
copy and paste all come from the scene.

| Import path | What it holds | React |
|---|---|---|
| `@weasel-js/diagram` | Everything below: traits, ports, edges, routers, bodies, the editing actions and contributions, stencils, diagram types, themes, `DiagramView`, layouts, sequence diagrams | Yes. `DiagramView`, the `use…` hooks, and `StencilGhost` are React, and the rest of the root imports `@weasel-js/core`'s root, which needs it. |
| `@weasel-js/diagram/layout` | The arithmetic half: bodies, ports, outlines, the `Graph` interface, every layout plan, the obstacle-avoiding router's search, line-jump crossings, label placement | No. Listed in `scripts/react-free-entries.mjs` as a server-side layout. It has no `buildGraph`, no routers, and nothing that reads a trait off a node. |
| `@weasel-js/diagram/effect` | Effect charts: a pipeline's stages and wires drawn in one of several looks, an editor, and a runner | `EffectChart`, `EffectEditor`, and `useEffectRunner` are React. |
| `@weasel-js/diagram/effect-audio` | Playing an audio pipeline through an `@weasel-js/audio` graph | `useLiveAudioRunner` and `useFollowAudioRunner` are React. Needs the optional peer `@weasel-js/audio`. |
| `@weasel-js/diagram/icons` | The package's icon table | No. |
| `@weasel-js/diagram-elk` | `elkPlan`, `elkPlanner`, `elkLayout`, `elkRootOptions`, `toElk`: a layout by ELK, the Eclipse Layout Kernel | No. It imports only `@weasel-js/diagram/layout`, `@weasel-js/geom`, and a type from `@weasel-js/core/math`; its one dependency is `elkjs`. |

diagram's peers are `@weasel-js/animator`, `audio` (optional), `core`, `font`, `geom`, `react`, `simulation`,
`text-tools`, and `react >=18`. diagram-elk's peers are `core`, `diagram`, and `geom`.

Derived nodes in general are [§3.7](../03-the-scene/07-derived-nodes.md), layout strategies on containers
[§3.9](../03-the-scene/09-layout.md), pages [§3.10](../03-the-scene/10-pages.md), traits and node data
[§3.2](../03-the-scene/02-nodes.md), tools [§5.12](../05-input/12-tools.md), and drops from outside the canvas
[§5.20](../05-input/20-content-arriving.md). The force layout runs on [§8.8](../08-motion/08-simulation.md)'s
integrator, and effect-audio plays through [§8.10](../08-motion/10-sound.md). Reading and writing Mermaid, DOT, and
XML diagram files is [§9.8](../09-data-in-and-out/08-diagram-files.md); charts are
[§10.2](02-scales-and-charts.md); themes in general are [§11.3](../11-app-chrome/03-themes.md).

**The plane.** Every coordinate the package computes or stores (a layout's places, a port, a waypoint, a route) is on
a `LayoutFrame`: by default the pose descriptor read directly, so world units on a 2D canvas. A host whose descriptor
answers in another space passes `frame` (every options bag that takes one extends `FrameOptions`).
`createSolidFrame` is the frame for solids lying on a plane of constant z, with `box3` and `translate3` for their
depth, which `force3` relaxes.

## Participants

| Name | Shape | Rules |
|---|---|---|
| `DiagramNode` | `{ ports?, pinned?, outline?, cluster?, container?, margin?, style?, ownStyle?, ownFont?, ownLine?, ownBand?, body?, header?, folded? }` | `ports` defaults to `DEFAULT_PORTS`. `pinned` keeps layout off it. `outline` is present only on a built body. `margin` is how far drawn extras (port labels) reach past its bounds; layout keeps neighbors that far off too. `style` is a theme role; the `own…` lists are what the author set by hand and a theme leaves alone. |
| `DIAGRAM_TRAIT_KEY` | `'diagram'` | The `data` key the default reader looks under. |
| `DiagramNodeReader` | `(node: DiagramNodeLike) => DiagramNode | null` | `DiagramNodeLike` is `{ id, kind: 'mark' | 'group', data }`. |
| `dataKeyReader` | `DiagramNodeReader` | The node's own `data.diagram`. Answers `null` for a trait that is an edge's (`from` and `to`), a label's, an anchor's, a mark's, an off-page tag's, a sequence's, or a lane's. |
| `createDiagramNodes(entries)` | `DiagramNodeEntry[]` → reader | Participants by kind: each entry is `{ name, matches(data), trait }`, `trait` a value or a function of `data`; first match wins. A node's own trait still wins, so `{ ports: [] }` opts one out. Throws on a repeated `name`. |
| `diagramNodeOf(node, read?)`, `isPinned(node, read?)` | | The trait through `read` (default `dataKeyReader`); whether it is pinned. |
| `sceneParticipants(scene)` | `ParticipantScene` → `ParticipantSource` | Every node at the pose it is **painted** at, in world, marked `hidden` or `locked` by the scene's node gates and carrying its `layer`. One thunk feeds both the ports and the graph. A scene with versions gives it a `generation`, so the port layer hit-tests through an index. |
| `isDiagramBody(node)`, `isBodyOrRegion(node)` | | A participant that is neither a container nor a cluster; that, or a container. |

`ParticipantSource<TPose>` is a thunk of `{ node, pose, layer?, hidden?, locked? }`, optionally with `generation()`.
A hidden or locked participant, or one on a layer the asking view does not paint, shows no ports and takes no
connect; the graph still reads it, so it is still laid out.

## Ports

A port's place is a `PortAnchor`, `{ u, v }` in the node's **normalized bounds**: `(0, 0)` the top-left, `(1, 1)`
the bottom-right, so a resize never moves it off the shape.

| `PortSpec` field | Meaning |
|---|---|
| `id` | Unique within the node. Edges name it. |
| `at` | Its anchor. |
| `sites?` | Other places it may sit, each a `PortSite` (`{ u, v, normal? }`). An edge meeting the port takes whichever of `at` and these faces its next point most directly. Everything that shows a port (the affordance, `portsOf`) reads `at`. |
| `type?` | Read by `canConnect`; uninterpreted otherwise. |
| `label?` | Drawn outside the node beside the wire. A built body draws it and keeps it in its `margin`. |
| `normal?` | The direction an edge leaves along, over the one the anchor implies; `null` for none. |

| Name | Rules |
|---|---|
| `COMPASS` | `nw`, `n`, `ne`, `e`, `se`, `s`, `sw`, `w` as anchors. |
| `DEFAULT_PORTS` | `n`, `e`, `s`, `w` at the edge midpoints: what a node naming no ports gets. |
| `portsOf(node, pose, opts?)` | Every port as a `Port` (`{ id, nodeId, point, normal, type?, label? }`). Pass the painted pose, `effectivePose`, not `node.pose`. Placed in the unrotated box, then on the outline where the node has one (a ray from the painted center through the anchor), then rotated about the box's center; `normal` rotates about the origin. An implied normal points away from the center, `(2u−1, 2v−1)` normalized, and is `null` at the dead center. Empty for a non-participant. |
| `portOf(node, pose, id, opts?)` | One port, or `undefined`. |
| `portSitesOf(node, pose, id, opts?)` | One port at `at`, then at each site. |
| `portLabelBox`, `portLabelsOf`, `marginOf`, `PORT_LABEL_GAP` (4) | Where a perimeter label goes: outside a side face above its wire, outside a top or bottom face right of it, off a corner, or centered above for a port with no direction. `marginOf` is how far the boxes reach past the bounds. |

`PortsOptions` is `FrameOptions` plus `read`.

## Edges are derived nodes

An edge is a leaf with `dependsOn: [from, to]` and a `derivePath` that runs a router (derived nodes,
[§3.7](../03-the-scene/07-derived-nodes.md)), so it reroutes whenever either end moves. It costs what a node costs:
right for hundreds of edges, wrong for ten thousand. Arrowheads are the stroke's `markerStart` and `markerEnd`.

| `DiagramEdge` field | Owner and meaning |
|---|---|
| `from`, `to` | `EdgeEnd`: `port?`, the port it names, else the one facing the other end; `laidOut?`, the port layout last named. `layoutOwnsPort(end)` while `port` is unset or equals `laidOut`. |
| `router?` | A key into the routers; unknown keys draw `straight`. |
| `waypoints?` | The author's stops, in world units; the router owns everything between them. |
| `laidOut?` | The waypoints layout last wrote. `layoutOwnsRoute(edge)` while `waypoints` is empty or equals it; `layoutWritesRoute` adds that the router is not `avoid`. |
| `route?` | The bends the `avoid` router last computed, kept so the edge draws without rerouting. |
| `hops?` | `EdgeHop[]` the line-jump pass last computed. |
| `offPage?` | `OffPageSplit`, set while its ends sit on different pages. |
| `style?`, `ownStyle?`, `ownLine?` | Theme role; the colors, and the width, dash, end markers, and trim, set by hand, which a theme leaves alone. |

`diagramEdgeOf(node)` reads the trait, `null` without both `from` and `to`.

**Resolving an end** (`resolveEnd`): a named port at whichever of its places faces the aim point (a place facing
away does not count), else the port of the node facing the aim most directly, ties to the nearer. Each end aims at
its nearest stored-route bend, else its nearest waypoint, else the other node's center. A self-edge naming at most one
port is drawn by `selfLoop`: out one side and back by the next one round, east then north, past a point outside the
corner at `selfLoopStandoff` (default half the node's shorter side).

| Router (`ROUTERS`) | Draws | Point type |
|---|---|---|
| `straight` | Through the waypoints in straight legs. | Any |
| `orthogonal` | Axis-aligned: leaves along the departing normal and arrives against the receiving one, one elbow where the ends face different axes, two where they share one. | `Vec2` |
| `bezier` | A cubic per leg along the ends' normals, smooth through each waypoint, sampled into points. `bezierFor(components)` runs it in any dimension given `PointComponents` (`VEC2_COMPONENTS` for the plane). | Any |
| `avoid` | The stored `route` while `routeHolds` says it still fits its ends and waypoints, else `orthogonal`. The route is computed at edit time (below). | `Vec2` |

A `Router<P>` is `(req: RouteRequest<P>) => readonly P[]`, `req` being `{ from, to, waypoints, route? }`, its answer
`from.point` first and `to.point` last.

| Name | Rules |
|---|---|
| `edgeDerivePath(opts?)` | The `derivePath`. `EdgeRouteOptions` is `PortsOptions` plus `routers` (default `ROUTERS`) and `selfLoopStandoff`. Returns `null` (nothing drawn) when the node is no edge, a dependency is gone, or an end offers no port. A split edge draws two stubs of `OFF_PAGE_STUB` (24) world units; an edge with `hops` bows over each. |
| `edgeRouter(opts?)` | The same, answering `ResolvedRoute` (`{ from, to, waypoints, points, stubs? }`) instead of a path. |
| `DIAGRAM_EDGE`, `EDGE_DERIVE_PATH` | `'diagram:edge'` and the default `derivePath`, one stable reference so `toJSON` finds its key. |
| `withDiagramRegistry(registry?)` | The consumer's registry with this package's `derivePath`, `derivePose` (label, cluster, anchor, off-page tag), container `layout`, and upgrade entries under it, so an edge round-trips through `toJSON` without the consumer wiring its key, and a save under the package's older names still loads. |

## Bodies

`buildBody(spec, at, opts)` returns `{ pose, specs }`: one container node carrying the trait, then one leaf per row,
row-port label, and perimeter-port label that wants drawing. Rows are ordinary text nodes, so the kit's text painter,
text editing, and selection work on them. The pose is `at` grown to fit, **never shrunk**. Every pose is in `at`'s
frame (the world) though each leaf names the body as `parent`, so pass the specs through `localizeWorldPoses`
before inserting them, as `diagramScene` does.

| `BodySpec` field | Default |
|---|---|
| `outline` | Required. An `Outline`: a registered name (`BuiltinOutline`, or one `registerOutline(name, def)` adds), or a `Path` drawn in the unit square and stretched over the bounds. |
| `rows` | Required. |
| `padding` | 8, between the outline and its rows. |
| `gap` | 4, between rows. |
| `verticalAlign` | `'center'`; or `'top'`, `'bottom'`. |
| `ports` | The four compass midpoints. A `ports` row's own ports are added either way. |
| `portLabels` | By port id, over each port's own `label`. |

| `Row` kind | Fields |
|---|---|
| `header` | `text`, `style?`, `id?`, `pad?` (`HEADER_PAD`, 4), `aside?` (set right, at least `HEADER_ASIDE_GAP`, 8, from the title). A band flush with the bounds, filled in the body's stroke. First row only; anywhere else throws. |
| `label` | `text`, `style?`, `id?`. A row with an `id` gets a scene node of that name. |
| `field` | `label`, `value`, `style?`, `id?`, `room?` (a value it is measured at least as wide as). Drawn `"label: value"`. |
| `ports` | `left?`, `right?` (each `RowPort`: `{ id, label?, type? }`), `height?`. Both sides take the longer side's slot count, so the nth input faces the nth output. A row port on a side replaces that side's compass default. |
| `slot` | `height`, `width?`, `id?`, `image?`. Space a consumer paints into. |
| `divider` | `inset?`. A rule `DIVIDER_HEIGHT` (4) tall, drawn by the outline painter. |

| `BuildBodyOptions` field | Meaning |
|---|---|
| `layer` | Required. |
| `id` | The container's id. Pass one for anything an edge or a layout `pin` names. |
| `measure` | `MeasureRowText`: `(text, style) => { width, height, capCenter? }`. Without it, sizes come from an estimate. `canvasMeasure(ctx)` measures on a 2D context. |
| `body(trait, pose)` | The container's data. |
| `row(text, box)` | A row's data, or `null` to leave it undrawn. `text` is already formatted. |
| `aside`, `portLabel` | The same for a header's aside and for port labels. Omitted, none drawn. |

The lower-level pieces are on both entries: `measureBody` (the `BodyFloor`, `{ minWidth, minHeight }`),
`growToBody`, `layoutBody` (each row's `RowBox`), `layoutRowPorts`, `bodyTrait` (the trait a spec implies), and
`bodyOutline`.

## Connecting

A connect is a drag binding on the port layer's affordance, not a mode: it starts from whatever tool is active, and
a press off a port falls through to that tool. One resolver answers both the live preview and the commit.

| `ConnectActionOptions` field | Default |
|---|---|
| `participants` | Required. The same source the port affordance reads, so what is grabbable and what is landable agree. |
| `id` | `CONNECT_ACTION_ID`, `'diagram.connect'`. |
| `canConnect` | `defaultCanConnect`. |
| `showsPort` | Every port. A port turned away is never a target. |
| `snapRadius` | 16 world units. |
| `router` | `'straight'`: the key the new edge names and the preview draws with. |
| `routers`, `edgeDerivePath` | `ROUTERS` and `EDGE_DERIVE_PATH`. With custom routers or a frame, pass the `edgeDerivePath` built over them and registered in the scene; without one, development warns. |
| `bodies` | `false`. With it, a release over a participant's body away from any port lands on the body. |
| `startFrom` | `'port'`. `'body'` lets a press off a port start from the participant under it. |
| `commit(edge, ctx)` | `commitEdgeToScene`: one leaf added as one history entry, on the source node's layer, and in a paged scene on the page both ends share, else in the page run. |
| `edgeStroke` | `DEFAULT_EDGE_STROKE`. |

`CanConnect` is `(from, to, moving?) => DropVerdict`, each end a `ConnectEnd`: a `Port`, or a `BodyEnd` (`{ kind:
'body', nodeId, point }`, the edge picking the facing port each time it routes). `true` lands; `false` is a silent no
and the end never snaps; a `DropRefusal`, `{ refuse }`, snaps, draws the target refused with the reason beside the
pointer, and lands nothing on release. `defaultCanConnect` refuses a port joined to itself and two typed ports of
different types; two ports of one node may join, and a body never joins its own node.

| Name | Rules |
|---|---|
| `createDiagramPortsContribution(opts)` | The port layer, the connect action, and its bindings, as one `ambient` entry. Options are the connect options and the port affordance's. |
| `createPortAffordance`, `createPortLayer`, `PORT_LAYER_ID`, `PORT_AFFORDANCE_KIND` | The affordance and its layer. Put the layer in `layers`, not an overlay, which paints and is never hit. Options: `shows(node, state)`, `showsPort`, `hitRadiusPx` (8), `sizePx` (7; 0 paints nothing but stays hittable), `fill` (a function is asked at each paint), `stroke` (with neither, the theme's `canvas-connector` and `canvas-port-edge`), `fillChanged` (the layer repaints on it, `watchThemeOf` say), `shape` (`'square'`), `cursor`, `strength` (`'exclusive'`). |
| `connectBinding(actionId?)` | The drag binding, targeted by the string `affordance:` form so a bare drag on the select tool cannot outrank it. |
| `createClaimPressAction`, `claimPressBindings`, `GRAB_PORT_ACTION_ID` | A port claims the whole press, so a bundle binding only `drag` drops the `pointerDown`; these absorb it. |
| `createConnectorTool(opts)`, `useConnectorTool(opts)`, `CONNECTOR_TOOL_ID`, `DRAW_CONNECTOR_ACTION_ID` | The connector tool: a drag bound to a connect with `startFrom: 'body'` and `bodies: true`, so it glues to shapes rather than ports. |
| `bodyAt`, `isBodyEnd` | The topmost body containing a point (its outline, else its bounds); whether an end is a body. |

## Editing edges

Each edit is an ongoing action behind its own affordance layer, gathered into contributions. Pass them in
`ambient` in this order, so a nearer handle wins: labels, ports, waypoints, edge ends.

| Edit | Names | Rules |
|---|---|---|
| Reconnecting an end | `createDiagramEdgeEndsContribution`, `createReconnectAction`, `reconnectBinding`, `RECONNECT_ACTION_ID`, `GRAB_EDGE_END_ACTION_ID`, `createEdgeEndLayer`, `commitReconnectToScene` | Lands where a connect from the other end would, through the same resolver and `canConnect` with from and to kept in order. `bodies` defaults to `true`. The commit rewrites the end (`{ port }`, or `{}` for a body) and `dependsOn` as one entry, moving the edge and its labels to the page its ends share. |
| Route handles | `createDiagramWaypointsContribution`, `createRouteEditAction`, `EDIT_ROUTE_ACTION_ID`, `createWaypointLayer`, `commitRouteToScene`, `routedData` | `routeHandles(drawn, stops, router)` gives a bar per segment under `orthogonal` and `avoid`, else a dot per waypoint and a hollow dot per leg (`RouteHandle` kinds `vertex`, `insert`, `segment`). The preview is the edge's own data with new waypoints, so it draws as the commit will. A commit drops layout's `laidOut` mark. |
| Route math | `dragVertex`, `insertWaypoint`, `removeWaypoint`, `dragSegment`, `pinSegment`, `unpinSegment`, `removeSegment`, `segmentAxis`, `simplifyStops` | Pure: each answers the new waypoints, never the whole route. A segment touching a port keeps a stub and jogs, so the end stays square. `removeSegment` and `unpinSegment` return `null` where they remove nothing. |
| Commands | `REMOVE_WAYPOINT_ACTION_ID`, `RESET_ROUTE_ACTION_ID`, `SET_ROUTER_ACTION_IDS`, `ROUTER_LABELS`, `createRouterActions`, `withRouter` | Double-click removes a waypoint, straightens a jog, or unpins an `avoid` segment, and declines otherwise. Reset route clears waypoints; it and the router commands are disabled where they would write a locked edge. Router labels: Around shapes, Orthogonal, Straight, Curved. Leaving `avoid` drops the stored route. |
| Following a drag | `waypointFollower` | Carries waypoints with a dragged shape. |

**Routing around shapes.** `createAvoidRouter(options?)` is an incremental router over plain data
(`AvoidInput`: `obstacles` and `edges`); `seed`, `update(input, { preview?, budgetMs? })`, `beginPreview`, and
`forget` reroute only what changed. An `AvoidObstacle` is a `shape` (blocks every connector), a `region` (blocks one
neither of whose ends is among its `members`), or a `label` (blocks all but its own edge). A connector whose search
finds nothing answers `null` and falls back to `orthogonal`.

| `AvoidOptions` field | Default (`AVOID_DEFAULTS`) |
|---|---|
| `clearance` | 10, from every obstacle |
| `bendPenalty` | 40, the cost of a turn in units of length |
| `crossPenalty` | 20, the cost of crossing another route |
| `spacing` | 8, between parallel runs after nudging |
| `margin` | 100, how far past a leg's stops the search first looks; doubles while no path fits |
| `labelClearance` | 4, from another connector's label |

`installAvoidRouting(scene, opts?)` (or `useAvoidRouting` as a child of `<SceneCanvas>`, after any
`waypointFollower`) adds a scene edit pass that reroutes what each live edit disturbed in that edit's own history
entry, and returns `{ router, follower, dispose }`; the `follower` reroutes near a dragged shape each frame within
`frameBudgetMs` (4). On install nothing reroutes. Every canvas that can drag the scene mounts `useAvoidRouting`, an
editable overview as well as the main canvas: the callers on one scene share one edit pass and router, which the first
to mount makes with its options and the last to unmount removes, and each gets a follower of its own over that router,
with its own `pixelSize` and `frameBudgetMs`, so a drag on any of them previews what it commits. `avoidSceneInput` reads a scene into an `AvoidInput`;
`createSpecRouter` routes `diagramScene` specs, rerouting only what changed between calls.

**Line jumps.** On while the document value `HOPS_DOC_KEY` (`'diagram:hops'`) holds `{ size }` (`DEFAULT_HOP_SIZE`,
5). `edgeHops(polylines, order, r, only?)` answers each connector's `EdgeHop[]` (`{ at, over, r }`): of two crossing
connectors the later in render order hops, only where the other passes from one side to the other, none within `2r` of an end or `r` of a bend of the hopping connector,
and hops nearer than `2r` merge. `withHops(route, hops)` draws them as half circles, dropping a stale one.
`installHops` and `useHops` run the edit pass, `hopFollower` hides hops during a drag,
`createToggleHopsAction` (`TOGGLE_HOPS_ACTION_ID`) writes the document value as one entry, and `createSpecHops(r, { composition? })`
does it for specs. `DIAGRAM_PASS_ORDER` runs the passes off-page (100), avoid (200), labels (300), hops (400).

## Labels

An edge label is a leaf node whose pose derives from its edge's path (`labelDerivePose`, `LABEL_DERIVE_POSE`,
registry key `DIAGRAM_LABEL`), so it never disagrees with the arrowhead. With no label trait, no edge, or no path, it
keeps its authored pose rather than snapping to the origin.

| `DiagramLabel` field | Meaning |
|---|---|
| `at` | `'start'`, `'mid'`, `'end'` (0, 0.5, 1), a fraction of the route's length, or `{ near: Vec2 }`, the route point nearest it. |
| `offset?` | World units off the route to the **left of travel**. Default 0, centered on the line. |
| `inset?` | For `'start'` and `'end'`: distance along the route from the end. Default 0. |
| `placed?` | `LabelSpot` (`{ at, offset }`) where placement moved it; read in place of `at` and `offset`. |
| `dodge?` | `false` keeps placement off it. |
| `draggedFrom?` | Where the label stood before a drag first moved it, as its author placed it; Reset label puts it back. Absent: no drag moved it. |

`LABEL_PLACEMENT` is `{ at: 'mid', offset: 9 }`; `END_LABEL_PLACEMENT` is `{ at: 'start', offset: 4, inset: 4 }`.
`edgeLabelSpec(edgeId, text, opts)` makes a label's node spec, id `edgeLabelIdOf(edgeId)` (`<edge>/label`), or
`endLabelIdOf(edgeId, end)` for an end label. `createEditEdgeLabelAction` (`EDIT_EDGE_LABEL_ACTION_ID`) adds or edits
a label on a double-click of an edge, and `createDiagramLabelsContribution` carries the label drag
(`MOVE_LABEL_ACTION_ID`), a click selecting the edge, and that double-click. `RESET_LABEL_ACTION_ID` puts a dragged one back at its `draggedFrom`.

**Labels that dodge.** `placeLabels(input, opts?)` moves each moving label, in id order, to the cheapest station
along its route or across the line: area over shapes ×1000, over placed labels ×100, routes covered ×10, plus
distance moved. It answers `LabelPlacements`, `null` for a label whose preference is best. Options: `gap` (2),
`tries` each way (4), `spacing` beyond the label's width (8). `installLabelPlacement` and `useLabelPlacement` run it as
an edit pass after routing; labels hold still during a drag. `createSpecLabelPlacer({ composition?, ...opts })` does it for specs.

## Structure

| Part | Names | Rules |
|---|---|---|
| Clusters | `DiagramCluster` (`inset?`, default 12 a side; `minWidth?`; `reorder?`), `clusterDerivePose`, `CLUSTER_DERIVE_POSE`, `DIAGRAM_CLUSTER`, `insetOf`, `DEFAULT_CLUSTER_INSET`, `boxAround`, `diagramClusterOf` | A cluster's box is a node depending on its members, its pose their union (margins included) grown by the inset. Nothing stores it. Ranked layouts give each cluster a column across every rank from its first member to its last. |
| Anchors | `DiagramAnchor`, `anchorDerivePose`, `ANCHOR_DERIVE_POSE`, `DIAGRAM_ANCHOR`, `diagramAnchorOf` | A node kept at a point on its dependency's bounds: a cluster's title. |
| Containers and pools | `DiagramContainer` (`role`: `'container'`, `'pool'`, `'lane'`; `header?`; `fitted?`; `inset?`; `reorder?`), `diagramContainerOf`, `titleIdOf`, `CONTAINER_LAYOUTS`, `laneStackLayout`, `CONTAINER_STENCILS`, `addLane`, `releaseMembers`, `createDiagramContainersContribution` | A container is a core `GroupNode` holding its members; its title is the child `<id>/title`. A pool stacks lanes along an axis (`DIAGRAM_POOL_ROWS_LAYOUT`, `DIAGRAM_POOL_COLUMNS_LAYOUT`), its header `POOL_HEADER_SIZE` (32), each lane at least `MIN_LANE_SIZE` (40). `CONTAINER_HEADER` is `{ side: 'top', size: 28 }`. The contribution carries lane boundary drags (`RESIZE_LANE_ACTION_ID`), add lane (`ADD_LANE_ACTION_ID`), and Release members (`RELEASE_MEMBERS_ACTION_ID`). |
| Dropping into | `diagramCanDropInto`, `diagramDropAt`, `diagramDropParentAt`, `stencilDropAt` | The `canDropInto` dep: a container or lane takes shapes and containers, a pool only lanes along its axis, a lane only a pool; bodies, edges, and labels take nothing; a plain group takes anything but a lane. `canReparent` has the last word. `diagramDropAt` answers `{ container, refuse? }`: with `refuse`, that container turned the node away, and a stencil dropped there is not inserted. |
| Reordering | `createReorderAction`, `REORDER_ACTION_ID`, `slotsAlong`, `createClusterReorderPreset`, `createClusterReorderContribution`, `STEP_REORDER_ACTION_ID` | A member of a cluster or container marked `reorder` drags along that axis (`show: 'bar'` draws an insertion bar, `'slide'` slides the others), or steps with Alt and an arrow key. Nothing is written: `commit` or the report hears `ReorderChange` (`{ parent, order }`). Beside the `move` feature, use the preset, which is tried first on the same press. |
| Connectors between pages | `installOffPageMarkers`, `useOffPageMarkers`, `offPageOps`, `offPageSplits`, `nextOffPageRef`, `offPageTagSpec`, `offPageTagId`, `createDiagramOffPageContribution`, `FOLLOW_OFF_PAGE_ACTION_ID`, `dataOffPage` | An edge whose ends' page ancestors differ is split: `offPage` holds `{ ref, from, to }`, it draws as two stubs, and each end gets a tag (`<edge>/offpage-from` and `-to`). Refs run A to Z, then AA, AB. The pass splits, joins, and retags in the edit's own entry; `offPageOps(scene, 'all')` brings an older document up to date. A double-click on a tag goes to the far page and selects the shape there. |

## Stencils and palettes

A `DiagramStencil` is `{ id, label, description?, outline, size, rows?, icon?, style?, themeRole?, padding?, gap?,
verticalAlign? }`; `rows` default to one empty label, and a click (a zero-size box) places it at `size` centered.
`stencilInsertOps(stencil, bounds, opts)` answers `{ id, ops }`, the ops that insert one as a single undo entry;
`opts` takes `layer` and `newId`, and optionally `measure`, `style`, `font`, `parent`, and `composition`.

| Name | Rules |
|---|---|
| `createStencilTool(stencil)`, `useStencilTool` | One tool per stencil, a declarative shell binding a drag to `@weasel-js/editing`'s `insert` action; its id is `stencilKind(id)`, `'stencil:<id>'`. |
| `useStencilInsert(stencils, opts?)` | Registers the `insert` dep for stencil kinds, passing any other kind to the dep it displaced. A stencil drawn inside a container becomes its member. Options: `layer`, `style`, `font` (12px sans-serif), `containers`, `containerStyle`, `laneStyles`, `theme`. |
| `useDiagramTools(opts)`, `DIAGRAM_TOOLS`, `STENCIL_TOOLS`, `stencilToolSet`, `createStencilTools` | Every tool the package ships, keyed by id, for `<SceneCanvas tools>`: the connector, a tool per stencil, and the sequence tools. Needs `presets.insert` and `useStencilInsert` beside it. |
| Groups | `FLOWCHART_GROUP`, `CONTAINERS_GROUP`, `NETWORK_GROUP`, `BPMN_GROUP`, `ORG_GROUP`, `MIND_MAP_GROUP`, `UML_GROUP`, `ERD_GROUP`, `STATE_GROUP`, `REQUIREMENT_GROUP`, `C4_GROUP`, `ARCHITECTURE_GROUP`, `KANBAN_GROUP`, each a `StencilGroup` (`{ id, label, stencils }`) over its list (`FLOWCHART_STENCILS`, `CONTAINER_STENCILS`, and so on); `STENCIL_GROUPS` holds them by id. |
| Dropping items from a palette | `dragItemProps(item)` makes a DOM element a source; `createItemDropContribution({ participants, canDrop?, requires?, report })` hears the carry (`DIAGRAM_ITEM_CARRY`). `report` gets an `ItemDrop`: the item and an `ItemDropTarget`, `{ target, container, index, at }`. Nothing is written. `CanDropItem` answers a `DropVerdict`. |

## Diagram types and themes

A `DiagramType` is `{ id, label, icon?, groups, edge?, layout?, notations? }`: the stencil groups a new diagram
opens with, a new connector's `router`, markers, and `dash`, the layout Auto layout runs (a key of `LAYOUTS`), and the
notations a page of it is written in. `DIAGRAM_TYPES` holds `flowchart`, `orgChart` (`tree`), `network`, `bpmn`,
`umlClass`, `erd`, `mindMap` (`radial`), `state`, `requirement`, `c4`, `block` (`grid`), `architecture`, and `kanban`.
The document value `DIAGRAM_TYPE_DOC_KEY` (`'diagram:type'`) holds `{ type, groups }`; `diagramTypeOf`,
`setDiagramType`, `addStencilGroup`, and `removeStencilGroup` read and write it, each write one undo entry. A scene
naming no known type reads as the catalog's flowchart.

A `DiagramTheme` is `{ id, name, roles, roleLabels?, defaultRole, edge, label, container, lane, page, font, series }`:
a `NodeStyle` per role (`DIAGRAM_ROLES`: default, accent, muted, positive, warning, negative), and styles for
connectors, labels, containers, lanes, and the page. Applying one writes literal colors into the scene, so nothing
that draws it needs the theme.

| Name | Rules |
|---|---|
| `DIAGRAM_THEMES` | `paper`, `night`, `blueprint`, `pastel`, `mono`. |
| `DIAGRAM_THEME_KEY` | `'diagram:theme'`: a shipped id or a whole theme. `diagramThemeOf(scene)` reads it; `diagramThemeFrom(value, fallback)` falls back to `night` for none, an unknown id, or a theme that fails `diagramThemeErrors`. |
| `applyDiagramTheme(scene, theme, label?, opts?)` | Recolors everything and saves the value, as one entry. Colors set by hand stay, locked nodes keep their look, and bodies whose face changed are laid out again. |
| `setDiagramStyle`, `setDiagramColor`, `setDiagramFontSize`, `diagramStyleOf`, `diagramColorOf`, `diagramFontSizeOf` | Naming a role hands back hand-set colors so the role shows; setting a color records it in `ownStyle`. |
| `roleStyle`, `roleEdgeStyle`, `themeEdgeStroke`, `themeFont`, `themeLabelStyle` | A theme read for a role, a connector, or a face. |
| `diagramThemeFromTokens(read, opts?)` | A theme from the host's `--wzl-*` values; an empty or unparseable token takes `paper`'s color. |
| `forkTheme`, `setThemeValue`, `addThemeRole`, `parseDiagramTheme`, `themeToJson` | Editing a custom theme and reading or writing it as a file. |

## `DiagramView`

`DiagramView` draws `DiagramSpec`s, the specs `diagramScene(data, opts?)` builds from plain `DiagramData`
(`{ nodes, edges, clusters?, containers?, pages?, pageLayout? }`), and reports every edit without writing it: the
host changes its data and passes new specs. New specs are reconciled into the scene it holds, so the view and the
selection stay put; a new `key` starts over. Text paints only in a registered font family, so call `@weasel-js/renderer`'s
`registerCanvasFont('sans-serif')` before mounting one with the defaults.

`diagramScene` gives every spec an id (`<id>/<k>` for text, `<edge>/label`, `<region>/title`) and throws on a repeated
id; an edge whose end is not a node is dropped. Its options: `layer` (`'main'`), `layout` (`'layered'`, or `'tree'`,
`'force'`, `'chain'`, `'radial'`, `'grid'`, `'none'`, or a `LayoutFn`), `layoutOptions` (over `{ order:
'barycenter' }`), `router` (`'bezier'`), `font` (12px sans-serif), `measure` (a character-count estimate, so it runs
without a canvas), `outline` (`'rect'`), `padding` (8), `gap` (4), `minWidth` (64), `labelPlacement`, `nodeStyle`,
`edgeStyle`, `clusterStyle`, `clusterPadding` (12), and `theme`.

| Props, by what they do | Rules |
|---|---|
| `specs` | Required. |
| `router: 'avoid'`, `labels: 'dodge'`, `hops` | Spec-level routing, label placement, and line jumps, in that order; derived from the specs and never reported. |
| `width`, `height`, `minScale`, `maxScale` (1), `anchor`, `fitPadding` (16), `bounded`, `refit`, `view`, `onViewChange` | The view fits the diagram until the user pans or zooms. Omit `width` and `height` to fill the parent. |
| `selectionMode` (`'single'`), `selection`, `onSelectionChange`, `onHover`, `onHeaderClick`, `pickEdges` | `pickEdges` defaults on when any edge-editing callback is set. |
| `onMove`, `onEdit`, `onResize`, `onDelete` | `onMove` hears `NodeMove`s (`{ id, x, y, parent? }`) and the `EdgeRoute`s a layout run rewrote. Store a move as the data node's `at` with `pinned: true`, and a route as the edge's `routed` and `routedPorts`, or the next build lays them out again. `onEdit` hears one gesture's edits together, for one undo entry. |
| `onConnect`, `onReconnect`, `connectBodies`, `canConnect`, `ports`, `portOptions` | `ports` is `'connect'` when `onConnect` is set, else `'none'`; `'show'` only draws them. |
| `onEditRoute`, `onEditLabel`, `onMoveLabel` | Report a `RouteChange`, an edge and end, and a `LabelMove`. |
| `onReorder`, `onEditContainer`, `canReparent` | Members reordered, and container and pool edits (`ContainerEdit`). |
| `onDropItem`, `canDropItem` | Items carried in from a palette. |
| `onEditSequence`, `tools`, `onToolsCreated`, `toolOptionValues`, `ambient` | Sequence editing, tools beside select, and the host's own contributions. |
| `overlays`, `pages`, `background`, `animator`, `live`, `enableKeybindings`, `className` | `overlays` are `DiagramOverlay`s (below). `enableKeybindings` defaults on when any editing callback is set. |

A ref holds a `DiagramViewApi`: `layout(algorithm?)` (a `DiagramLayout`: `'layered'`, `'tree'`, `'force'`, the
default, `'chain'`, a `LayoutFn`, or a `LayoutPlanner`), animated, its moves reported to `onMove` once settled;
`fit()`; `live`; `worldAt(clientX, clientY)`; `visible()`; `rectOf(id)`; and `subscribeFrame(fn)`.
`diagramLayoutOf(specs)` reads what layout placed in a build, in the shapes `onMove` reports, so a host can store it
without mounting a view. `fitDiagram` computes a fit.

## Layout

A `LayoutFn` is `(graph, opts?) => LayoutResult`, a map of node id to new top-left; one that also routes has
`plan`, answering a `LayoutPlan`: `{ moves, waypoints?, labels?, ports? }`. A `LayoutPlanner` answers a plan now or
as a promise. A `Graph` is an interface (`nodes`, `edges`, `clusters?`, `node(id)`, `outgoing(id)`, `incoming(id)`),
so a caller with its own data implements it; `buildGraph(source, opts?)` reads one from a scene (root entry only).
Every layout is a pure function of the graph, and pinned nodes stay put; `movesFrom` anchors an answer onto the first
pinned node, else onto the graph's current low corner. A node with a `margin` is laid out as its footprint (`planOf`, `plannerPlan`).

| `LayoutOptions` field | Default | Read by |
|---|---|---|
| `direction` | `'down'`; `'up'`, `'right'`, `'left'` | Ranked layouts; `force`, `radial`, and `grid` ignore it |
| `nodeGap` | 48 (`DEFAULT_NODE_GAP`) | All |
| `rankGap` | 96 (`DEFAULT_RANK_GAP`) | All; `grid`'s row gap, `nodeGap` when unset |
| `order` | `'seeded'`: keep the order nodes and edges already sit in, so a re-run moves nothing; `'barycenter'` cuts crossings | `layered` |
| `pin` | none, beyond `pinned: true` | All |
| `tolerance` | `1e-6`, the least move worth writing | All |
| `chain`, `chainSide` | The longest path; `'after'` | `chain` |
| `grid` | `GridOptions`: `columns` (all in one row), `clusterColumns`, `spans` (1), `skips` (0) | `grid` |

| Layout (`LAYOUTS`) | What it does |
|---|---|
| `layered` | Ranks along `direction`: cycles turned around, ranks by network simplex, a placeholder per crossed rank, ranks ordered, nodes aligned. Its plan routes long edges through the placeholders and names compass ports facing the next and last rank (`layeredRoutes`). Clusters keep a column through every rank. |
| `tree` | Depth along the rank axis, each parent centered over its children's block, subtrees packed as solid rectangles (never under a neighbor's overhang). Any graph lays out as a forest (`forestOf`), a node with two parents going to the one a depth-first walk in graph order reaches first. |
| `force` | Relaxation seeded from where nodes stand, no randomness, O(n²). **Not idempotent**: pins and `tolerance` keep a second pass from scrambling. `ForceOptions`: `iterations` (300), `linkDistance` (160), `linkStrength` (0.35), `charge` (−3000), `gravity` (0.02), `padding` (24), `clusterStrength` (0.2). `force3` relaxes solids in depth too. |
| `chain` | One run on a line, everything else hung beside the chain node it is fewest edges from; its plan gives each hung edge a track. |
| `radial` | A mind map: the first root in the middle, branches dealt to the lighter side, each side a horizontal tree. |
| `grid` | Rows of a fixed column count in graph order; a cluster is a grid inside its cells. Edges ignored. |

| Running one | Rules |
|---|---|
| `applyLayout(scene, result, opts?)` | Writes the moves (translating each node, never re-posing it) and `routes` as one entry labeled `'Layout'`. Returns how many nodes moved; writes nothing when nothing changes. |
| `routesOf(graph, plan)`, `routeWrites` | The edge half: writes only what layout owns (see `layoutOwnsRoute`). An `avoid` edge only gets its ports named. |
| `layoutDiagram(scene, source, algorithm, opts?)` | `buildGraph`, the layout, and `applyLayout` in one. |
| `createLayoutAction(opts)`, `LAYOUT_ACTION_ID` | The `'diagram.layout'` action; `algorithm` defaults to `'layered'`. |
| `useLiveLayout(opts)` | A run on core's `usePoseRun`: `force` relaxes each frame, anything else eases over `frames` (24). A node another gesture owns is a pin. Returns `LiveLayout`: `start`, `stop` (commit now), `cancel`, `restart`, `isRunning`. |

**ELK.** `elkPlan(graph, opts?)` lays a `Graph` out with ELK and resolves an `ElkPlan`: the `LayoutPlan` plus
`clusters` (each box), `routes` (each edge end to end), and `unheld` (pinned nodes ELK put elsewhere: only the first
pin holds, and an edge at another gets no route or port back). `elkLayout` answers the moves alone; `elkPlanner(opts)`
is a `LayoutPlanner` for `useLiveLayout` or `DiagramView.layout`, its own options over the run's. `ElkLayoutOptions`
is `LayoutOptions` less `order`, `chain`, and `chainSide`, plus `elk` (default elkjs's bundled build, imported on
first use and run on the calling thread; pass one on a worker for large graphs) and `elkOptions`, applied over
`elkRootOptions`: `elk.layered`, `NETWORK_SIMPLEX` node placement, the direction, both gaps, and
`INCLUDE_CHILDREN`. Rules that bite: `elk.json.shapeCoords` and `edgeCoords` are forced to `ROOT`; `elk.edgeRouting:
SPLINES` throws, since routes are read as polylines; a graph naming two participants or clusters by one id rejects. A
port an edge does not name is the declared port nearest where ELK met the node, on that face where there is one.

## Sequence diagrams

`SequenceData` is `{ participants, steps, boxes?, autonumber? }`: participants left to right, each step one row,
a `SeqStep` being a `SeqMessage`, `SeqNote`, `SeqMark` (activation, create, destroy), or `SeqFragment` of
`SeqSection`s. `sequenceLayout(data, opts?)` places it; `sequenceSpecs(data, opts)` draws it as specs, throwing
when two parts would share an id. A sequence is edited as data: `DiagramView`'s `onEditSequence` hears each
`SequenceEdit` as the sequence's new data, and the pure editors (`insertMessage`, `moveStep`, `wrapSteps`,
`addParticipant`, and the rest of `sequence/`), `createDiagramSequenceContribution`, and `useSequenceTools`
(`SEQUENCE_TOOLS`) do the work. The trait reader excludes a sequence's root and parts, so they take no connectors.

## Effect charts

`@weasel-js/diagram/effect` draws an `EffectPipeline`, `{ stages, wires, clusters?, types? }`: each `EffectStage`
has an `id` (never starting with `~`), a `title`, a `kind` (`'stage'`, `'decision'`, `'source'`, `'sink'`), and
typed inputs and outputs. An `EffectDoc` adds where stages sit (`places`), pages, routes, and labels.

| Name | Rules |
|---|---|
| `EFFECT_LOOKS` | `nodeGraph`, `rack`, `lanes`, `compact`. An `EffectLook` is `(pipeline, options?) => EffectLookResult`: `DiagramData`, scene options, and colors. `LOOK_THEME` is `night`. |
| `EffectChart`, `EFFECT_MIN_SCALE` | A chart to pan, zoom, and pick a stage in. Register its font family first. |
| `EffectEditor` | Wires output to input through ports, reconnects and deletes, drags stages (freely under `nodeGraph`, along the main line under `rack` and `lanes`), and edits clusters. |
| `addStage`, `addWire`, `canWire`, `reconnectWire`, `removeStages`, `moveToCluster`, … | Pure edits on a doc. |
| `checkPipeline(pipeline)` | Every `EffectProblem`; never throws. `readEffectDoc(value)` throws `EffectDocShapeError` at the first wrong field. |
| `runPipeline(pipeline, opts)`, `createEffectRunner(opts)`, `useEffectRunner` | Runs stages in `runOrder` through `EffectEvaluators`; a stage nothing reaches is skipped, a thrower sets its `error`, a cycle never runs. `imageEvaluators` and `IMAGE_STAGE_TYPES` ship. |
| `createLiveAudioRunner`, `useLiveAudioRunner`, `livePlan`, `diffPlans`, `AUDIO_STAGE_TYPES` | effect-audio: compiles a pipeline's audio stages into a graph and patches it as the pipeline changes. |

## Overlays and hover

A `DiagramOverlay` is `{ target, placement?, offset?, key?, content }`, `content` a React node: DOM held against a node, cluster, or
edge (an edge's midpoint), placed after every paint so it follows pans, zooms, resizes, and layout frames. `placement`
defaults to `'center'`; a side flips when it has no room, and stays inside the view. An overlay whose target is gone
is hidden. Hover is `onHover(id | null)`; an edge answers only while edges are picked.

## Read from

`packages/diagram/diagram/package.json`, `README.md` (headings), and `src/` (`index.ts`, `layout.entry.ts`,
`effect.entry.ts`, `effect-audio.entry.ts`, `types.ts`, `trait.ts`, `ports.ts`, `portLabels.ts`, `portLayer.ts`,
`portAffordance.ts`, `edge.ts`, `edgeTrait.ts`, `routers.ts`, `route.ts`, `selfLoop.ts`, `polyline.ts`,
`buildBody.ts`, `body.ts`, `bodyNode.ts`, `bodyRules.ts`, `bodyFit.ts`, `outline.ts`, `connect.ts`,
`connectTargets.ts`, `connectorTool.ts`, `contribution.ts`, `reconnect.ts`, `waypoints.ts`, `waypointAction.ts`,
`routeCommands.ts`, `routerCommands.ts`, `avoid/` (`index.ts`, `types.ts`, `router.ts`, `install.ts`,
`useAvoidRouting.ts`, `holds.ts`, `specRoutes.ts`), `hops/` (`types.ts`, `crossings.ts`, `draw.ts`, `install.ts`,
`follower.ts`, `useHops.ts`, `hopsAction.ts`, `specHops.ts`), `labelTrait.ts`, `label.ts`, `edgeLabel.ts`,
`labels/` (`place.ts`, `install.ts`, `specLabels.ts`, `useLabelPlacement.ts`), `cluster.ts`, `clusterBox.ts`,
`containers/` (`index.ts`, `trait.ts`, `layouts.ts`, `laneStack.ts`, `containerStencils.ts`, `canDropInto.ts`,
`containerActions.ts`), `reorder.ts`, `clusterReorder.ts`, `offPage/` (`trait.ts`, `split.ts`, `install.ts`,
`follow.ts`), `dataPages.ts`, `stencil.ts`, `stencilTool.ts`, `diagramTools.ts`, `itemDrop.ts`, `itemDropTarget.ts`,
`stencils/`, `diagramTypes/` (`index.ts`, `types.ts`, `catalog.ts`, `doc.ts`), `theme/` (`types.ts`, `themes.ts`,
`resolve.ts`, `fromTokens.ts`, `applyTheme.ts`), `DiagramView.tsx`, `diagramViewProps.ts`, `fromData.ts`,
`dataTypes.ts`, `sceneSync.ts`, `overlays.tsx`, `graph.ts`, `layout.ts`, `layoutFrame.ts`, `layoutAction.ts`,
`routeWrites.ts`, `live.ts`, `layered.ts`, `force.ts`, `force3.ts`, `radial.ts`, `tree.ts`, `grid.ts`, `chain.ts`,
`passOrder.ts`, `sequence/` (`index.ts`, `types.ts`, the headers of `layout.ts` and `specs.ts`), and `effect/`
(`types.ts`, `looks.ts`, the headers of `draw.ts`, `EffectChart.tsx`, `EffectEditor.tsx`, `check.ts`, `docShape.ts`,
`runner/runPipeline.ts`, `runner/runner.ts`, `audio/plan.ts`, `audio/liveRunner.ts`)); `packages/diagram/diagram-elk/package.json`
and `src/` (`index.ts`, `elkPlan.ts`, `toElk.ts`, `fromElk.ts`); and `scripts/react-free-entries.mjs` (2026-12-13).

Not yet covered here, and still to be read from the source: each `DataNode`, `DataEdge`, `DataCluster`, and
`DataContainer` field in full; `ContainerEdit` and `DiagramEdit`; the outline table's built-in names and
`registerDiagramShape`; marks on a node (`registerMarkShape`); face remeasuring (`installFaceRemeasure`) and
`relayoutBodies`; `applyDiagramEdit` and `useMirroredSelection`; collapsed bodies; the sequence editors, tools, and
params one by one; each effect look's options, the runner's state and options, and the audio runner's options; the
layered layout's steps (`layered/`); and the live layout's force producer options.
