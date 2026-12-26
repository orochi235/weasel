# 47. Diagrams

Stoat has drawn its own connectors since Chapter 25: a handle on a selected box, a line to another box, and a link
node that follows both. This chapter hands that job to `@weasel-js/diagram`, the package WeaselChart is built on.
Its connectors leave from ports, route around the boxes in their way, carry labels, and refuse a connection with a
reason. The same package lays a page out in one undoable step, and every box Stoat makes, a stencil's included, takes
part.

```weasel-embed
chapter: 47
width: 832
height: 756
```

The page opens as a flow: Start, Work, and Done in a row, each joined to the next by a connector from its right edge
to the next box's left. Choose Arrange, then Move group: Work and Done drop 40 units and both connectors bend to meet
them. Choose Arrange, then Auto layout: Work and Done come back in line with Start, as one entry, and Undo sends them
down again. Point at the middle of Start's bottom edge: a small square marks a port there, and the cursor turns to
Stoat's link cursor. Drag from it to the middle of Done's bottom edge and let go, and the History panel gains Connect.
Drag from Start's right edge to Work's left, and the target is drawn refused with the reason beside the pointer, since
the two are joined already; letting go adds nothing. Double-click a connector to give it a label.

## Participants

A **participant** is any node whose data carries the `DiagramNode` trait under the key `diagram`. The node keeps its
kind, its painter, and everything else it had: a Stoat box is still a mark drawn by Stoat's painter, with one field
more. An empty trait takes every default, so `{}` is enough:

```ts
--8<-- "stoat/src/steps/47-diagram/model.ts:box-data"
```

```ts
--8<-- "stoat/src/steps/47-diagram/document.ts:opening-box"
```

`ports` replaces the default ports and `pinned` keeps layout from moving the node. Chapter 36's large document writes
no trait, so its 50,000 boxes take no part. A host that cannot add a field to its data names participants by kind
with `createDiagramNodes`. [Participants](reference/10-other-spaces/03-diagrams.md#participants) has every field.

## Ports

A **port** is a place on a participant where a connector may end. Its place is an anchor in the node's normalized
bounds, where `(0, 0)` is the top-left and `(1, 1)` the bottom-right, so a resize carries the port along. A node that
names no ports gets `DEFAULT_PORTS`: `n`, `e`, `s`, and `w`, the middle of each edge.

| `PortSpec` field | Meaning |
|---|---|
| `id` | The name a connector stores for its end. |
| `at` | Its anchor, such as `COMPASS.e`, `{ u: 1, v: 0.5 }`. |
| `sites` | Other places the same port may sit. A connector takes whichever faces its next point most directly. |
| `type` | A tag the connect rule reads: by default, two typed ports join only when their types match. |
| `normal` | The way a connector leaves, over the one the anchor implies. |

`portsOf(node, pose)` answers each port's point in the world, given the pose the node is painted at. The ports are
drawn and grabbed by an affordance layer (Chapter 18): a 7-pixel square each, hit within 8 pixels, and claiming the
whole press, so a drag that starts on a port connects and never moves the box beneath it. A contribution's layers are
hit before the kit's own chrome, and a selected box's resize handles sit where its ports are, so Stoat shows ports
only on boxes that are not selected. [Ports](reference/10-other-spaces/03-diagrams.md#ports) has the placement rules.

## Edges

### A connector is a derived node

A connector, which the package calls an **edge**, is Chapter 25's derived node: a leaf whose `dependsOn` names the two
participants and whose `derivePath` routes between their ports, so it follows either one wherever an edit or a drag
puts it. What it stores is the trait, which says which port each end names and which router draws it, and the stroke:

```ts
--8<-- "stoat/src/steps/47-diagram/model.ts:edge-data"
```

The opening document writes its two connectors as a connect writes one, after the boxes they depend on:

```ts
--8<-- "stoat/src/steps/47-diagram/document.ts:connector"
```

The routers are `straight`, `orthogonal` (horizontal and vertical legs along each port's normal), `bezier` (a curve
per leg), and `avoid`, Stoat's: orthogonal legs kept 10 units clear of every participant in the way.

A node's function is saved as the key it has in the scene's registry (Chapter 25), and the package's functions have
keys of their own. `withDiagramRegistry` adds them under Stoat's, so a connector and its label survive Save, the session, and
undo:

```ts
--8<-- "stoat/src/steps/47-diagram/document.ts:diagram-registry"
```

### Connecting

The package builds what a canvas needs to connect as contributions (Chapter 17), which Stoat returns from its own
preset's `build`, since they read the canvas's scene and selection:

```ts
--8<-- "stoat/src/steps/47-diagram/diagram.ts:diagram-preset"
```

`sceneParticipants(scene)` is the source every part reads: each node at the pose it is painted at, so a port follows
a box through a drag before anything is written. `createDiagramPortsContribution` carries the port layer, the connect
action (Chapter 14's ongoing kind), and the bindings that start it from a press on a port. A connect is a binding,
not a tool: it starts from whichever tool is active. With `bodies` on, a release anywhere over a box lands on the box,
and the connector takes whichever of its ports faces the other end. The `commit` here is the package's own,
`commitEdgeToScene`, inside a batch that names the entry Connect.

### Refusing with a reason

`canConnect` decides whether a connector may join two ends, and answers with Chapter 23's drop verdict: `true` lands,
`false` is a quiet no, and `{ refuse }` is a no with a reason, drawn at the target while the pointer is over it.
Stoat keeps the package's rule and adds its own, one connector between any two boxes. A loop from one port of a box
to another is the pair of that box with itself, so a box may have one loop beside its connectors to other boxes. What
two boxes a connector joins is its `dependsOn`, not where it is kept, and grouping a connector moves it into the group,
so the rule looks through every node:

```ts
--8<-- "stoat/src/steps/47-diagram/diagram.ts:can-connect-in"
```

`createDiagramEdgeEndsContribution` puts a handle on each end of a selected connector. Dragging one onto another box
**reconnects** that end, through the same rule; `moving` names the connector being changed, so it does not refuse
itself.

### Waypoints, routing around shapes, and line jumps

An `avoid` connector's route is worked out when an edit happens and stored in its data, so drawing it never searches.
`useAvoidRouting` installs that search as an edit pass (Chapter 25), which reroutes what each edit disturbed in the
edit's own undo entry, and a follower that previews the reroute while a drag runs. Both canvases show one scene and
both can drag, so each mounts it: the two share one edit pass and router, and each canvas has its own follower, so a
drag in the overview previews the reroute it commits as a drag in the main canvas does:

```ts
--8<-- "stoat/src/steps/47-diagram/diagram.ts:avoid-routing"
```

Stoat leaves out two more: `createDiagramWaypointsContribution`, handles that drag a route into `waypoints` it then
passes through, and `useHops`, a jump where one connector crosses another.
[Editing edges](reference/10-other-spaces/03-diagrams.md#editing-edges) has both.

## Labels

A connector's label is a text node of the kit's, so Chapter 26's text preset paints and edits it. Its pose derives
from the connector's route, so it rides the line wherever the route goes. `createEditEdgeLabelAction` adds one on a
double-click of a connector, in the face and color it is given, and opens it for typing; a double-click on anything
else is declined, so a box's label still opens as before. Its data is the kit's text data with the label trait,
which says where along the route it sits:

```ts
--8<-- "stoat/src/steps/47-diagram/model.ts:edge-label-data"
```

`at` is `'start'`, `'mid'`, `'end'`, or a fraction of the route's length, and `offset` moves it off the line to the
left of travel. [Labels](reference/10-other-spaces/03-diagrams.md#labels) covers labels at the ends and labels that
move aside from what they would cover.

## Bodies

A flowchart shape has an outline, perhaps a title band, and rows of text. `buildBody(spec, at, opts)` builds one as
nodes: a container carrying the trait, and an ordinary text node per row, so each row is edited as any text is.
Stoat's boxes are not bodies, since Stoat paints them itself; the trait makes them participants all the same.
[Bodies](reference/10-other-spaces/03-diagrams.md#bodies) lists the row kinds.

## Structure

A **container** is a group whose trait says so, with a title of its own; a **pool** stacks **lanes**; a **cluster**
is a box derived around its members. Stoat's group and lane are none of these, so Auto layout moves Work and Done
within the group and leaves the group's border where it was, where a `fitted` container would fit itself around them
again. [Structure](reference/10-other-spaces/03-diagrams.md#structure) has each part's rules.

## Stencils

Stoat's stencil palette carries a box onto the page (Chapter 27), and the box arrives through Stoat's `insert` dep,
which now writes the trait. A stencil therefore lands as a participant, with ports of its own:

```tsx
--8<-- "stoat/src/steps/47-diagram/BoxInsert.tsx:new-box-data"
```

The package has stencils of its own: a `DiagramStencil` is an outline, a size, and rows, built as a body.
`FLOWCHART_STENCILS` and the other groups hold the shapes of many kinds of diagram, `useStencilInsert` registers
the `insert` dep that builds them, and `dragItemProps` with `createItemDropContribution` carries any palette item onto
a canvas. [Stencils and palettes](reference/10-other-spaces/03-diagrams.md#stencils-and-palettes) has them.

## Layout

A **layout** reads the participants and connectors as a graph and answers a new place for each participant. Each is
a pure function, and pinned participants stay put.

| Layout | Places |
|---|---|
| `layered` | Ranks along `direction`, each connector pointing from one rank to the next. |
| `tree` | Each parent centered over its children. |
| `force` | Where a relaxation leaves them, as Chapter 46's simulations do. |
| `chain` | One run on a line, the rest hung beside it. |
| `radial` | A mind map: a root in the middle, branches either side. |
| `grid` | Rows of a fixed number of columns, connectors ignored. |

`layoutDiagram(scene, source, plan, opts)` builds the graph from a source, runs the plan, and writes every move as one
undo entry (Chapter 7). It takes no origin: the answer starts at the corner the participants' bounds start at now,
unless a participant is pinned, and then it is laid around that one. A plan knows nothing else on the page, so Stoat
takes the three steps one at a time and checks the answer before writing it. `buildGraph` reads the participants on
the page in view, less the lane's boxes, which the lane's own layout places. `planOf` answers each box's new corner,
anchored as `layoutDiagram` anchors it, and `applyLayout` writes the moves and the routes `routesOf` reads from the
plan, as one entry. `buildGraph` pins a locked box, or one in a locked group or layer, so the plan places the others
around it and holds only moves that will be written. Only the boxes that move are checked: when one would
leave the page, cover the lane, or land on a locked box, nothing is written. A plan with no moves is a page already
laid out, unless planning again without the pins would move something, and then the locks are named as the reason:

```ts
--8<-- "stoat/src/steps/47-diagram/autoLayout.ts:auto-layout"
```

The ranks run right with the 60-unit gap the opening boxes stand at, so on the opening page the plan's answer is
where the boxes already are. Auto layout is a command (Chapter 28), enabled while a page is in view, and a row at the
foot of the Arrange menu. Its status line says what each run did: how many boxes it moved, or why it moved none:

```ts
--8<-- "stoat/src/steps/47-diagram/commands.ts:auto-layout-command"
```

With `order: 'seeded'`, the default, `layered` keeps the order the boxes already stand in, so a second run moves
nothing. **ELK**, the Eclipse Layout Kernel, is a side example: `@weasel-js/diagram-elk` lays the same graph out with
the `elkjs` library, and `elkPlanner(opts)` hands its answer to a run that eases the boxes there. Stoat stays on the
built-in plans, which answer at once and bring no dependency.
[Layout](reference/10-other-spaces/03-diagrams.md#layout) has every option.

## Sequence diagrams

A sequence diagram is edited as data, not as nodes placed by hand. `SequenceData` lists the participants left to right
and the steps top to bottom, `sequenceSpecs` draws it, and each edit answers the sequence's new data. Its parts take
no connectors. Stoat has none. [Sequence diagrams](reference/10-other-spaces/03-diagrams.md#sequence-diagrams) lists
the editors.

## Files

`@weasel-js/diagram-formats` moves diagrams in and out of other tools. Every format reads and writes one
**interchange document**, a `DiagramDocument` of pages, and only `documentFromScene` and `documentSpecs` know
scenes, so a format is written once. It ships `DIAGRAM_JSON`, the whole document; `DIAGRAM_DRAW_XML`, draw-style XML;
`DIAGRAM_MERMAID`; and `DIAGRAM_DOT`, for Graphviz. A read or a write answers a sentence for each thing the other side
cannot hold. Stoat adds none: its Save writes the whole scene (Chapter 11).
[Diagram files](reference/09-data-in-and-out/08-diagram-files.md) has every format.

## The example

| File | Change |
|---|---|
| `diagram.ts` | New: the connector's stroke and label face, the connect rule, the preset carrying ports, reconnect, and labels, and `AvoidRouting`. |
| `autoLayout.ts` | New: Auto layout over the page in view, written only when it stays on the page and off the lane. |
| `model.ts` | A box may carry the trait; a connector and its label join `StoatData`, and `LinkData` is gone. |
| `document.ts` | The opening boxes carry the trait and two connectors join them, the registry is the package's, and the session's keys carry this chapter's number. |
| `BoxInsert.tsx`, `edits.ts` | A drawn, dropped, or added box carries the trait. |
| `preset.ts`, `Stoat.tsx` | The diagram preset replaces the connect preset, and the main canvas routes connectors. |
| `commands.ts`, `menus.ts` | Auto layout, under Arrange. |
| `cursors.ts` | The link cursor now shows over a port. |
| `file.ts`, `upgrade.ts`, `large.ts` | New: Open upgrades a Chapter 46 file's links and boxes; the large document's box ids get a helper. |
| `theme.ts` | The token the old handle's edge was painted in is gone. |
| `connect.ts`, `link.ts`, `handle.ts`, `centers.ts` | Deleted: the old connector, its handle, and the box centers its drag snapped to. |

A file Chapter 46's Stoat saved opens here as this chapter's document. After the label upgrade from Chapter 26,
`withDiagramParts` (`upgrade.ts`) turns each link, saved under `stoat:link`, which this registry does not hold, into a
connector between the same boxes with no ports named, so each end takes the port facing the route, and gives each box
with no trait an empty one, so it has the four ports. The large document's boxes are drawn with no trait on purpose,
and `isLargeBoxId` in `large.ts` tells them apart by their ids. The history saved beside such a file then reports
mismatched, as it does for an upgraded label. Export (Chapter 40) draws a connector
with the kit's painter for derived paths and its label with the text painter `exporting.ts` already registers, so
both reach an SVG and a PDF; the PDF draws the label's text as an image and reports its family, as it does a box's.

## Testing the step

```tsx
--8<-- "stoat/src/steps/47-diagram/Stoat.browser.test.tsx"
```

The first test pins the opening connector's gray between Start's east port and Work's west port, both read from the
document's poses; a second drag between them adding no entry; and the connector's end beside Work's west port after
Move group and gone from there after Undo. The second drags from Start's south port to Done's and pins one Connect
entry and a third connector in the session. The third runs Move group, then Auto layout, and pins one entry that
moves the boxes on the page in view, not the second page's; every box inside the page and clear of the lane; and
one Undo putting every pose back. The fourth pins that a stencil lands with the four default ports. They run in a browser because the canvas draws through WebGL 2, which jsdom lacks, and the pixels
prove the route was drawn where the ports are.
