# 19. Snapping, guides, and measuring

Since Chapter 14 a box goes exactly where it is let go. This chapter gives it places to land. Drag Start a little
to the right and it jumps onto a grid line; drag it near the group's top edge and it lines up with that edge
instead, with an orange line showing what it met. Drag down from the strip along the canvas's top and a guide
follows the pointer, landing as one "Add Guide" entry in the history; a box dragged near it snaps to it. Drag a
connection from Start's handle toward Work and its end settles on Work's center before you let go. Untick "Snap"
and every drag lands where it is released again.

```weasel-embed
chapter: 19
width: 832
height: 600
```

Most of it is presets from `@weasel-js/guides`, turned on through `features` the way Chapter 17 turned on
`presets.draw`. Stoat adds three pieces of its own: rulers in `rulers.ts`, a snap source in `centers.ts`, and a
connect action that asks for snapping, in `connect.ts`.

## The pieces

**Snapping** moves a gesture's point onto something worth landing on. Every gesture that snaps asks the same
pipeline, through the **`snap` dep** that every `<SceneCanvas>` provides:

| Piece | What it is |
|---|---|
| A **session** | What `snap.begin(request)` returns when a drag starts. Each frame the action hands it the pointer, `session.at(point, mods)`, and uses the point it gets back; on release it calls `session.end()`. |
| A **source** | Something that offers places to land: the grid, ruler guides, other boxes' edges, the equal gaps between them. |
| The **resolver** | Ranks what every source offered, all together, and picks one move. |
| The **readout** | A layer that draws what the result met: the line along an aligned edge, a gap's size, a point. |

**A gesture never talks to a source.** The kit's move does not know a grid exists; it asks its session, and the
grid is one of the sources the session asks. So adding the grid to Stoat made the move, the resize, the box tool's
corners, and the ruler guides snap to it at once, and a source added later reaches every one of them. Sources come
from the presets' `snapSources`, from `<SceneCanvas snap={{ sources }}>`, and from a single gesture's request.

## The model

A source does not move anything. It answers in terms of **probes**: points on the thing being dragged that ought
to land somewhere. Each probe has a **role**, and a source says which roles it serves:

| Role | Where it is |
|---|---|
| `pointer` | The pointer, for a gesture that places a point: a box tool's corner, a guide, a connector's end. |
| `box` | The dragged box's left, center, and right (and top, middle, and bottom), on its drawn box, stroke included. |
| `origin` | The node's pose origin, which a grid lands in a turned container, where no edge lines up with it. |
| `anchor` | A point the app declares on a node, such as a hanger's hole. |
| `geometry` | The nearest point of the node's own outline. |

A source answers with **candidates**: for one probe, a **locus** where it may land, written as a point plus zero,
one, or two directions. No direction is a point, one is a line, and two is a plane: a box's center is a point
locus, a grid line a line locus.

Before any source answers, the gesture decides the subspace its move is held to. Unconstrained, that is the whole
plane. With Shift held, the kit's move is held to the nearest of the axes and diagonals through the press, and a
snap then lands where that line meets a target, so a constraint and a snap never disagree.

## Ranking

The resolver combines the candidates within reach, one constraint from each, and keeps the best combination by
these keys, in order:

1. **Required first.** A source can mark a candidate required, met whatever its distance. Angle steps under Shift
   are the common case.
2. **Targets over fallbacks.** A source is a `target` or a `fallback`. A fallback only holds an axis no target in
   reach claims. The grid is a fallback with unlimited reach: it always has an opinion, and never overrides one.
3. **Points over lines.** A combination that pins more of the move wins: a point beats a line, and a line beats
   nothing. Two lines through different probes combine, which is how a box's left edge lines up with one box while
   its top lines up with another.
4. **Distance on screen.** The smaller move wins, measured in screen pixels.
5. **Order.** On a tie, the source asked first wins.

**Reach is in screen pixels**, so a target pulls from the same distance at any zoom. A source may set its own; the
rest use the kit setting `targets.snapPx`, 8 by default (Chapter 18 introduced the `targets` settings).

Drag Start up 7 pixels and both kinds of answer are in play. Its drawn top, at 32, is about 2 from the group's top
edge, a target, and its bottom, at 114, is 6 from the grid line at 120, a fallback. The target wins on the second
key alone, and Start lines up with the group. The marks the readout draws are every in-reach candidate the result
meets, not only the winners, so when three boxes share the edge you landed on, all three lines show.
[Snapping](reference/05-input/18-snapping.md) has every field of the request, the session, and the resolver.

## Modifiers

Two keys change every snapping drag while held:

| Role | Default key | Effect |
|---|---|---|
| `snap.suspend` | Ctrl | No source answers. The Shift constraint still applies. |
| `snap.constrain` | Shift | Holds the move to an axis or diagonal, a resize to its aspect, an angle to 15° steps. |

These are **modifier roles**: names for what a held key means, which a binding can map to another key.
[Keys](reference/05-input/09-keys.md) covers them. An action that snaps declares `SNAP_ROLES` as its
`modifierRoles`, and reads which are held with `snapMods(ctx)`.

The "Snap" checkbox on the toolbar, the kit's `Checkbox`, turns snapping off for both canvases.
`<SceneCanvas snap>`'s `enabled: false` makes every frame behave as though Ctrl were held:

```tsx
--8<-- "stoat/src/steps/19-snapping/Stoat.tsx:snap-on"
```

```tsx
--8<-- "stoat/src/steps/19-snapping/Stoat.tsx:snap-prop"
```

## Grids

Stoat has drawn a grid since Chapter 4, its spacing a document value since Chapter 11. `createGridPreset` draws
the same grid and adds a grid source on the same lines, so what is drawn is what snaps:

```tsx
--8<-- "stoat/src/steps/19-snapping/Stoat.tsx:canvas-features"
```

The preset fills the canvas's `grid` slot, so the canvas no longer lists a grid layer of its own. It is rebuilt
when the spacing changes, as the layer was. The grid lines up a box's drawn edges, stroke included, which is why
Start, with a 2-pixel stroke, lands with its pose one unit inside the line.

`spacing` takes more than one number. `{ x: 20, y: 10 }` sets each axis apart, and an axis left out has no lines
and does not snap. An axis can be `{ pitch, offset, from, to }`, a pitch whose lines pass through `offset` within a
range, or `{ at: [...] }`, lines at listed positions for uneven bays. A container can run a grid of its own, which
its children snap to in its frame, turned as it is: the preset's `snap.gridOf` names each container's grid, and
`sceneGridRegions` hands the layer the same regions to draw.
[Placement aids](reference/06-editing/11-placement-aids.md#grids) covers units, regions, and cells.

## Rulers and guides

`createRulers` builds rulers along a canvas's top and left edges. A drag off the top ruler places a horizontal
**guide**, a world-space line that is a snap target; a drag off the left ruler places a vertical one. A drag on a
placed guide moves it, and dropping it back on a ruler removes it.

**Guides live outside the document.** They are kept in a `GuideStore`, here the one `useGuides()` holds in React
state, and they are not scene nodes, so they are not saved with the file. Placing, moving, and removing one is
still one undo step each, "Add Guide", "Move Guide", and "Remove Guide", because the rulers commit an op that
writes to the store and joins the canvas's history. Opening a file clears them, outside the history: guides
placed over one document would go on drawing and snapping in the next, and the load has already dropped the
entries that would undo them.

Stoat wraps the rulers in a hook that returns them with a preset:

```ts
--8<-- "stoat/src/steps/19-snapping/rulers.ts"
```

```tsx
--8<-- "stoat/src/steps/19-snapping/Stoat.tsx:main-features"
```

The hook hands back two presets. `preset` carries the rulers' contribution, which follows the view, claims presses
on the two strips, and runs the drag. `guides` carries the guides layer, which draws every guide across the canvas,
and `guideSnapSource`, which offers each guide as a line. The guide being placed is itself a `point` gesture, so it
snaps to the grid and to other boxes like any other. **One rulers object serves one canvas**, so only the main canvas
gets `preset`, added to the features the two canvases share. The guides belong to the document, not to the strips,
so `guides` is one of those shared features (the `guides` in the grid's list above): the overview draws them and
snaps to them too, and both canvases repaint when one moves. The guide being dragged is drawn by the rulers, so the
overview shows it where it lands. The strips themselves are chrome over the canvas, drawn by `<Rulers>` from
`@weasel-js/ui-canvas`:

```tsx
--8<-- "stoat/src/steps/19-snapping/Stoat.tsx:rulers"
```

Chapter 30 returns to it with the rest of the UI kit. `DOCUMENT_UNITS` is the document's **unit scope**, the
unit system its lengths read in; Stoat counts in pixels, and Chapter 23 gives containers units of their own.

## Alignment and spacing

While a box moves, its siblings offer lines through their edges and centers, and the gaps already between them.
`createSpacingHintsPreset` turns on both sources:

```tsx
--8<-- "stoat/src/steps/19-snapping/Stoat.tsx:alignment"
```

`align: true` adds `alignmentSnapSource`: each sibling's two edges and center on each axis, as targets. Siblings
share a parent, so Start lines up with the group, and Work with Done. When the result meets one, the readout draws
an orange line from the dragged box to the farthest sibling on it. The spacing source, on by default, offers
positions that repeat a gap already between two siblings, or center the box between two; a met gap is marked, with
its size, wherever it occurs. The `filter` keeps the backdrop and the links out, so a box lines up with boxes and
groups only. The preset also adds a readout: hold Alt over a box and it shows that box's distances from the
selection.

## Measuring

A **measurement** is a line between two world points, read as a distance, an offset, and an angle.
`@weasel-js/measure` keeps each one as a scene node on an **annotation layer**: a layer whose nodes are drawn,
saved, and undone with the document, while export and ordinary picking pass them by. Stoat does not measure yet,
but the parts plug into the same canvas:

| Piece | Goes in | Brings |
|---|---|---|
| `createMeasurementsContribution(scene, measurements)` | `<SceneCanvas ambient>` | The measurement painter and layer, and dragging a measurement's ends under any tool. |
| `useMeasureTool({ measurements })` | The canvas's tools | The measure tool, on M: a drag draws a new measurement. |
| `measureEndSource()` | A canvas's snap sources | Measurement ends as targets. |
| `<MeasureReadout>` | Beside the canvas | A chip showing the current measurement, with commands that move or turn the selection by it. |

`createMeasurements({ layer })` makes the one object they share: which measurement is picked, the one being
drawn, and whether the tool is active. Both ends of a new measurement snap through a session, the end with the
start as its `origin`, so Shift holds the line to 15° steps from where it began.
[Measuring](reference/06-editing/12-measuring.md) covers the node's data and every command.

## Writing a source

A connector should end at a box's center, which no shipped source offers. Stoat writes one:

```ts
--8<-- "stoat/src/steps/19-snapping/centers.ts"
```

A source has an `id`, the `roles` it serves, and optionally the `gestures` it answers and a `reachPx` of its own.
`collect` runs once a frame with the probes of its roles, where the unsnapped drag puts them, and yields
candidates. Three rules keep a source honest:

- **Cull by reach.** `q.inReach(probe, at)` says whether a target is near enough to a probe on screen; yield only
  what is. The resolver drops the rest anyway, so culling is for cost.
- **Skip what is excluded.** `q.exclude` holds the nodes being dragged, which offer no targets.
- **Assume no order.** A source cannot know what else is registered, and cannot win by running first.

The reach here is 24 pixels, three times the canvas's, since a center sits deep inside its box. The `mark` is what
the readout draws when the result lands on the candidate: a `point` mark with the `center` glyph.

`boxCenters` takes the drop's own pick, `boxAt`, and offers a center only where that pick answers the box the center
belongs to. A box whose center lies under another box offers none, so the line never ends on a mark the release
would not link. `BOX_CENTERS` is the same source with no pick to agree with.

## An action that snaps

Chapter 18's connect action took the pointer as it was. Now it opens a session when the drag starts, runs every
pointer move through it, and ends it on release:

```ts
--8<-- "stoat/src/steps/19-snapping/connect.ts:snap"
```

The request says what kind of gesture this is and where it began:

| Field | Here |
|---|---|
| `gesture` | `'point'`: one point placed, with a `pointer` probe. A move or resize asks with `'move'` or `'resize'`, and the session builds box probes. |
| `press` | Where the drag began. |
| `origin` | The fixed end of the line, the source box's center. |
| `exclude` | The source box, so its own center is not a target. |
| `sources` | `boxCenters(boxAt)`, asked for this gesture only, after the canvas's own sources and under the same ranking. |
| `omit` | `'grid'`: a connector's end should not jump between grid lines on its way to a box. |
| `constrain` | `{ step: SNAP_ANGLE_STEP }`: with Shift held, the line keeps to steps of 15° from the source's center. |

So the box centers are not on the canvas at all: the box tool and the rulers never see them. The alignment
sources still answer, as they answer any `point` gesture, but a center is a point and beats their lines.

The source is handed `boxAt`, the drop's own pick, and offers a center only where that pick answers the center's
box: one covered by another box, or outside the group the canvas has entered, offers none, so the line never snaps
somewhere the release would not link. One function, `reach`, says for each move what a release would link and where
the line ends: the box at the snapped point, or, where a guide pulled the point just off the box under the pointer and
Shift is not held, that box. A snap onto the source, or a release on it, links nothing, even over a box it covers.
While there is a box, the line ends at its center, where the link will; otherwise at the snapped point. The overlay
and the drop both read that answer, so the line shown is the link made, and a release the page never saw links what
the line last showed. The source box is checked again on every frame, and once it is deleted, replaced, hidden, or
locked, itself or through a group or its layer, the drag offers nothing.

The action declares `SNAP_ROLES` as its `modifierRoles`. The handle claims a press whatever is held, and a spec
naming no `mods` matches only an unmodified press, so its bindings take `ANY_MODS`; `snapMods` still reads Shift
and Ctrl from each move:

```ts
--8<-- "stoat/src/steps/19-snapping/connect.ts:drag-binding"
```

`snap` joins `requires`, but the action still works without the dep: `snap` is then `null`, and the end follows
the pointer as it did. `end()` runs in a `finally`, so a canceled drag clears its marks too.

## The example

The grid, alignment, and the rulers are presets on the canvas, so the kit's move, resize, and box tool snap to
them without naming any of them. The one source Stoat names is the one its own drag adds. `preset.ts` is
unchanged from Chapter 18.

## Testing the step

```tsx
--8<-- "stoat/src/steps/19-snapping/Stoat.browser.test.tsx"
```

The tests pin one claim each: the grid pulls a box onto its lines, and with "Snap" off a drag lands unsnapped; a
sibling's edge, a target, beats the grid; a guide placed off the ruler is one "Add Guide" entry and holds a box's
edge; and Stoat's own source puts a connector's end on a box's center, which shows as a level line through the
gap. Each reads pixels clear of Start's stroke and handles, and they run in a real browser because the canvas
needs WebGL.
