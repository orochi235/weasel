# Snapping

How every gesture in weasel finds what to snap to, picks one answer, and shows it. For someone
adding a snap target, wiring snapping into a host, or writing an action that snaps. It covers the
model the resolver works on, how it ranks, how to write a source, the modifier roles, the readout,
and how a 3D host uses the same pipeline.

## The pieces

| Piece | What it is | Where |
|---|---|---|
| `snap` dep | `begin(req)` → a session; every snapping action calls it at press | `SnapDep`, core |
| session | `at(point, mods)` each frame for a point, `angle(theta, mods)` for an angle, `end()` on release | `SnapSession`, core |
| source | one kind of target: a grid, guides, path anchors, sibling edges | `SnapSource`, core and the packages that own the geometry |
| resolver | ranks every source's candidates together and returns one move | `resolveSnap`, `@weasel-js/geom/nd` |
| readout | one layer that draws what the result met | `createSnapReadoutLayer`, mounted by every `<SceneCanvas>` |

A gesture never talks to a source. It hands the session the point the dispatcher gave it and gets
back the point it should use. Points are ctx coordinates: world in 2D, screen in a 3D host.

Gestures that snap: move and alt-drag clone, resize, rotate, insert (drag and click-place), pen and spiro placement,
pen handles, anchor and handle drags in path edit, measure, ruler guide drags, the symmetry center and axis,
and diagram's route handles.

## The model

A gesture's raw move from the press is `δ₀`. The session looks for a `δ` near it.

**Probes** are points on the subject that should land on something. Each has a role, and a source
is only ever offered probes of the roles it names:

| Role | Probes | Typical sources |
|---|---|---|
| `origin` | each moved root's pose origin, read through an `OriginProjection` | grid, on a turned container's lattice |
| `box` | the subject's drawn box (stroke included): its min, center and max corners; on a resize, the moving edges | grid, ruler guides, alignment, equal spacing |
| `geometry` | on a move, the subject's own snap target nearest the press within reach, then its nearest outline point within reach, then the press. If no source answering the gesture names this role, the probe stays at the press. | path targets, 3D boxes |
| `pointer` | the pointer, for point gestures; the dragged corner, for a resize | path targets, measurement ends, grid, ruler guides, alignment, 3D sources |
| `anchor` | points a node declares in its own box frame (`snap={{ anchors }}`), on a move | grid, which then lands them in place of the box |

**Loci** are where a target allows a probe to be: a point plus zero, one or two directions — a
point, a line, or a plane. A locus may carry a span (a segment, a bounded face); a result outside
it fails. A path anchor is a point; an alignment edge, a ruler guide or one axis of a grid is a
line; a 3D box face is a plane.

A **candidate** is one locus offered for one probe. Since a move shifts every probe by the same
`δ`, each candidate constrains `δ` to an affine subspace whose codimension is the locus's.

**The input subspace `H`** is where `δ` must stay whatever is snapped:

| Gesture | `H` |
|---|---|
| any gesture whose request sets `along` | that line, overriding every row below |
| move, point gesture | the whole plane |
| Shift (`snap.constrain`) on a move or an anchor drag | the line through the press at the nearest multiple of 45° |
| Shift on a line insert, a measurement, a rotate, a symmetry axis | the nearest multiple of 15° (`SNAP_ANGLE_STEP`) about the start or pivot |
| Shift on a pen handle | the nearest multiple of 45° about its anchor |
| Shift on a resize corner | the box's diagonal through the fixed corner |
| resize edge handle | the handle's axis |
| 3D move | the plane through the subject perpendicular to `up` |

Snapping within `H` is an intersection, so a constraint and a snap never disagree: Shift on a
line insert lands where the 15° line meets a guide.

A rotate, the symmetry axis, and a control handle under path-tools' handle snap run the same
resolver in one dimension: `δ` is an angle, targets are angles, and reach is turned into radians
through the screen tangent at the constrained angle and press radius, capped at 30° near the pivot.

## Ranking

Reach is measured in screen pixels. The kit setting `targets.snapPx` (default 8) is every source's
reach unless the source sets `reachPx`; `<SceneCanvas snap={{ reachPx }}>` overrides the setting
for one canvas. A candidate whose solution moves its probe further than its reach on screen is out. A move within `1e-9` px of the limit counts as in reach.

The resolver combines in-reach candidates — up to `dim(H)` of them, each adding a constraint, all
within reach at the combined `δ` — and ranks the combinations by these keys, best first:

1. **Target-tier codimension.** A source is a `target` (default) or a `fallback`. The grid is a
   fallback with unlimited reach: it fills any axis no target claims and never displaces one, so a
   combination pinning more of `H` with targets wins whatever fallbacks the other adds.
2. **Codimension within `H`.** A point beats a line, and a line beats nothing. Two lines through
   different probes combine, which is how x aligns to one shape while y aligns to another.
3. **Screen displacement**, smaller first: the largest distance any member's probe moves from
   where `δ₀`, held to `H`, put it. Distances within `1e-9` px of the least displacement count as equal.
4. **Order.** Candidates are numbered in source order, then in the order each source yields them,
   and the combination whose lowest numbers come first wins.

The combined `δ` is the least-squares one: of the moves that meet every member, the one that moves
their probes least on screen, taken together. In perspective, where one move carries probes different distances,
that can take one past its reach though another move that meets them all would not. Then `δ` is the move whose
largest ratio of screen move to reach is least, and the combination is out only when that is past a
reach too. A zero-reach probe must stay fixed on screen within the same pixel tolerance. The perspective search extends up to `1e8` world units from the starting move.

A candidate may be `required`: the result must meet one, whatever its reach. Shift's angle step instead fixes the input angle. Each probe keeps its 24 nearest in-reach candidates of each tier, and every required one.

The marks drawn are those of every in-reach candidate the result meets, not only the winning
combination's: when three siblings share the edge you landed on, all three lines show. A candidate
whose source yields no mark draws nothing: a ruler guide's does not.

`snap.suspend` (Ctrl) turns every source off for the frame; `H` still applies.
`<SceneCanvas snap={{ enabled: false }}>` does the same for every frame until it is set back, which
is how an app's snapping toggle works (WeaselDraw's View › Snapping, Mod+Shift+;, `SNAPPING_KEY`
in `@weasel-js/editor`).

## Sources

| Source | Package | Tier | What it offers |
|---|---|---|---|
| `pathSnapSource(opts)` | core | target | path targets: anchors, box centers, crossings, tangent and perpendicular points from the gesture's `origin`, midpoints, extremes, quadrant points, the nearest point on a stroke; `only` and `kinds` pick them |
| `measureEndSource(opts)` | measure | target | measurement ends |
| `rotationSnapSource()` | core | target | quarter turns and other nodes' angles, for a rotate |
| `gridSnapSource({ spacing, origin?, unitSystem?, scopes?, gridOf?, id? })` | guides | fallback | the grid line either side of each box or pointer probe, on each axis (the origin probe, on a turned container's lattice; a subject's anchor probes, when it declares any); with `scopes`, on the pitch of the unit scope the subject sits in, or for an insert the scope of its `parent` |
| `guideSnapSource({ getGuides })` | guides | target | ruler guides |
| `alignmentSnapSource(opts)` | guides | target | siblings' edges and centers, and an optional page box |
| `spacingSnapSource(opts)` | guides | target | positions that repeat a gap already between siblings, or center between two |
| `handleSnapSource(opts)` | path-tools | target | a control handle's angle steps and its partner's angle |
| `boxSnapSource`, `alignPlaneSource`, `groundGridSource` | kernel3d | target, target, fallback | 3D box corners, edges, faces and centers; planes through each box's min, center and max; the ground grid |

Every `<SceneCanvas>` asks two sources of its own: `rotationSnapSource()` (id `'rotation'`) and
`pathSnapSource({ only: ['anchor'] })` for point gestures (id `'path-snap'`). A source you register
with the same id replaces one; `snap={{ omit: ['rotation'] }}` drops one.

Sources reach a canvas three ways, asked in this order. Two of them sharing an id throw when a
gesture begins, since one would silently replace the other:

- `<SceneCanvas snap={{ sources }}>`;
- a feature preset's `snapSources` — `createSpacingHintsPreset` is a spacing source, and an alignment one with `align`;
- `useSnapSource(source)` from a component under the canvas, while it is mounted.

`gestures` limits which gestures ask a source; the default is every gesture but `rotate` and
`handle`.

## Writing a source

A source names the probe roles it matches and yields candidates from `collect`, which runs once
per frame:

```ts
import type { SnapSource } from '@weasel-js/core';

/** A vertical line at x = 300 for origin and pointer probes, marked while met. */
const margin: SnapSource = {
  id: 'margin',
  roles: ['origin', 'pointer'],
  *collect(q) {
    for (const p of q.probes) {
      const { min, max } = q.reachBounds(p);
      if (300 < min.x || 300 > max.x) continue;
      yield {
        probe: p.id,
        locus: { at: { x: 300, y: p.at.y }, dirs: [{ x: 0, y: 1 }] },
        mark: { kind: 'line', from: { x: 300, y: 0 }, to: { x: 300, y: 1000 } },
      };
    }
  },
};

<SceneCanvas snap={{ sources: [margin] }} /* … */ />;
```

What `collect` is handed (`SnapCollect`):

| Field | |
|---|---|
| `gesture` | `'point'`, `'move'`, `'resize'` |
| `probes` | the probes of this source's roles, where `δ₀` puts them |
| `delta0` | the raw move |
| `box`, `boxAt(δ)` | the subject's drawn box at `δ₀`, and where another move puts it (move and resize) |
| `sides` | on a resize, the sides of `box` the drag moves and each one's rate per unit of `δ`; a turned box's extent moves off its axis |
| `drawnBox(id)` | another node's box, measured the way `box` is |
| `ids`, `parent` | the subject; for a gesture with none yet, the container what it draws lands in, absent for the top of the tree |
| `exclude`, `include` | nodes that offer nothing (the subject and its subtree); nodes that alone offer targets |
| `origin` | where the geometry being drawn starts: a line's first end, the pen's previous anchor |
| `also` | geometry the gesture brings that is in no node: the still parts of a path being edited |
| `reachPx` | the reach that applies to this source, in screen px |
| `reachBounds(probe)` | a box (`{ min, max }`) holding everywhere the probe can land within reach, for querying an index or testing a line or plane across an axis |
| `inReach(probe, target)` | whether a target, a point or a box, is where the probe could land within reach |
| `drawnAs(id)`, `drawnGeneration` | the level-of-detail rung the gesture's view draws a node at: `'full'`, `'box'` for its pose box in place of its geometry, `null` for one not drawn; and a number that moves when an answer may have. Absent with no level of detail |
| `scene` | the scene, absent in a host with none |
| `frameOf(id)` | a node's own frame, the turned coordinates its box is laid out in, as `toWorld` / `toLocal`; undefined for a node with no box |
| `plane` | the parallax plane the probes are in; a target the camera draws (a grid, a guide) is carried into it |

Rules a source follows:

- **Cull by reach.** Yield only what could be in reach (`q.inReach`, `q.reachBounds`), so a scene
  with thousands of nodes does not hand the resolver thousands of candidates. The resolver drops
  anything out of reach anyway; culling is for cost. Both may take in a little more than the reach
  and never less. Ask them of the locus, not of geometry it was derived from: they answer for where
  the gesture can carry the probe, which in 3D is a plane or a line.
- **Offer only what is drawn.** A node `q.drawnAs?.(id) === null` is at a `'none'` rung or folded into a container
  drawn as one item, so nothing of it is on screen to land on; one at `'box'` still has its box's edges, not its
  path's anchors. This is apart from reach. A source that keeps its targets between frames keys them on
  `drawnGeneration` beside the scene's version, since a zoom mid-drag moves it.
- **Never assume an order.** A source does not know what else is registered and cannot win by
  running first.
- **Curves are re-solved each frame.** A target that depends on the probe (nearest on a stroke, a
  tangent) is emitted as a point locus for the probe's current position.
- **Marks are world coordinates.** A mark that depends on where the probe lands is a function of
  the resolved `δ`: `mark: (delta) => ({ kind: 'point', at: { x: p.at.x - q.delta0.x + delta.x, … }, glyph: 'center' })`.
- **A target that depends on the rest of the subject says whether it holds.** `holds: (delta) => boolean`
  on a candidate is asked at the resolved `δ`; a member that answers `false` is dropped and the move
  resolved again, as `spacingSnapSource` drops an equal gap another axis's snap carries the box away
  from (2026-11-11).
- **Angle targets** come from `angles(q)` on a source whose `gestures` include `'rotate'` or
  `'handle'`, yielding `{ angle, required?, mark? }` in radians.

## The modifier roles

Every snapping action declares two roles in its `modifierRoles`, so a binding can remap them:

| Role | Default | Meaning |
|---|---|---|
| `snap.suspend` | Ctrl | no source answers; `H` still applies |
| `snap.constrain` | Shift | builds `H`: the angle step, the axis lock, the resize aspect lock |

A path-edit handle drag declares no `snap.suspend`: Ctrl already holds the handle's length there.
`snapMods(ctx)` reads both for an action of your own; `SNAP_ROLES` is the declaration to spread
into its `modifierRoles`.

## Writing an action that snaps

Begin at press, ask each frame, end on release:

```ts
const session = ctx.deps.snap?.begin({ gesture: 'point', press, origin: lineStart });
// each move (with no snap dep, the point stands as it is):
const point = session ? session.at(ctx.world, snapMods(ctx)).point : ctx.world;
// release or cancel:
session?.end();
```

`SnapBegin` also takes `ids` (the subject, which offers nothing), `parent` (where an insert's new
node lands: `insertAction` and `placeAction` pass the container the `insertInto` dep names), `handle` and `box` for a resize,
`pivot` and `theta0` for a rotate, `also`, and `constrain` (`{ step }`, `'axis'` or `'aspect'`),
which is what Shift turns into `H`. Declare `snap` in the action's `requires`. `pointSnap()`
wraps the cycle for a tool that places one point per click.

A gesture can change what it asks without touching the canvas. `sources` adds sources for this
gesture only, asked after the canvas's and ranked with them; `omit` names ids this gesture skips,
whether listed, registered or a default (diagram's route handles omit `'path-snap'`). A gesture
source sharing an id with one still asked throws, as two canvas sources do.

## The readout

Every `<SceneCanvas>` mounts one screen-space readout layer that draws the marks of the snap in
flight: point glyphs with labels, alignment lines, equal-gap marks, and distances. Sessions write
them to the canvas's outcome store, which the `snapReadout` dep also exposes, so the Alt-hover
`createDistanceReadoutContribution` writes its distances into the same store. A mark's `color` overrides the
readout's; `snap={{ readout: false }}` hides the layer and `readoutStyle` sets its defaults. Each writer holds
a place of its own in the store (`store.writer()`), writes its marks and `held` together in one change, and
leaves at its end, uncovering the writer beneath: a point placed while a cursor's trail is live leaves the
trail's marks and `held` in place. The store shows the newest writer's outcome. Its `held()` says whether a
snap holds the gesture, a grid line's included; the distance readout writes it false.

The debug overlay's `snap` feature (`?debug=snap`) draws every candidate the resolver weighed in
the newest active snap session’s last frame, filled where the result met it. Ending that session reveals the previous session’s frame.

## 3D

The resolver is written over n-vectors, so a 3D host uses the same sources, ranking and marks with
`Vec3` points. kernel3d's `createSnap3dDep(world, { sources, reachPx, kitSettings, store })` is its
`snap` dep, reading its reach from `targets.snapPx` in `kitSettings`. It honors a gesture's
`omit` and passes `ids` and `parent` on to its sources; a gesture's `sources` are 2D, so it does not
ask them and warns once in dev. Two sources
sharing an id throw, as on a canvas:

- A move's `H` is the plane through the subject perpendicular to `up`, the plane `translate`
  already moves on; an insert snaps the pointer on the ground plane.
- The session still answers in ctx coordinates, which in a 3D host are screen points: it projects
  the snapped world position back, and `translate` and `createInsert3dDep` cast it onto the same plane,
  so `InvocationCtx` stays 2D. The round trip is exact only to rounding: a box snapped to a ground
  grid line can store `0.4999999999999929` for `0.5`.
- `boxSnapSource`, `alignPlaneSource` and `groundGridSource` are its sources, and
  `projectSnapMarks(marks, viewport)` turns the store's `Vec3` marks into screen lines and points
  for the host to draw.

Reach in 3D is a cone about each probe's ray (a cylinder under a parallel projection), cut by the
plane or line the gesture moves on. There is no world distance that stands for it: over ground seen
at a grazing angle, 8 px runs several units into the view, so a target that far off along it snaps
and one as far off across it does not. Where the ground runs to its horizon within reach of a
probe, `reachBounds` is infinite and only `inReach` culls.

A host with no scene at all, such as a bare camera, takes `createPointerSnapSession`. Any other host
with neither `<SceneCanvas>` nor kernel3d builds its session from `gatherSnapCandidates`
(asks the sources, each with the reach `createSnapReach2d` gives a 2D view), `resolveHolding` (runs `resolveSnap` again without members that do not hold),
and `resolvedSnapMarks` (the marks of what the result met).

## Decisions

Calls made in the design, kept so they are not re-argued by accident:

- The resolver lives in geom, pure and dimension-free; each source lives with the package that
  owns its geometry (2026-10-17).
- Points beat lines through codimension, and per-axis alignment falls out of combining lines (2026-10-17).
- The grid is a fallback, so alignment beats the grid on an axis instead of adding to it (2026-10-17).
- One reach setting, `targets.snapPx`, default 8, with a per-source override (2026-10-17).
- `snap.suspend` is Ctrl everywhere except path-edit handle drags; Alt keeps its own meanings
  (clone, insert from center, breaking a handle's mirror) (2026-10-17).
- The grid and ruler guides line up the drawn box, stroke included: the same box the selection chrome,
  resize, alignment and spacing measure (ruled 2026-10-29). A stroked shape lands half a stroke
  width from where its pose origin would. Insert and the pen still snap the pointer, before there
  is a stroke to measure. On a turned container's lattice, which no world-axis box can line up
  with, the grid keeps the pose origin.
- On a resize that turns or skews the box, equal spacing measures the box's axis-aligned extent,
  stroke included, as it measures siblings; the extent's sides the drag moves snap, each through
  the resize along the handle's own axis. Alignment and spacing marks span the box where it lands
  (ruled 2026-10-29).
- Under Shift an edge resize scales the free axis about the start box's center (`edgeAspect`), so
  the sides of that axis move too and are offered, each through the resize along the handle's
  axis, which stays `H`. The ends of the dragged edge spread sideways, so the edge's midpoint is the
  box probe while the lock is held (2026-12-25).
- Handle snapping stays angular: a one-dimensional angle about the anchor, keeping the length (2026-10-17).
- A move gains Shift axis lock, and a rotate gains quarter-turn and sibling-angle targets without
  Shift (2026-10-17).
- Every canvas snaps point gestures to other nodes' anchors by default; the other path kinds are
  opt-in through `pathSnapSource()` (2026-10-18).
- Container slots and layout drops are not snapping: they decide which parent a node joins, and
  stay move behaviors (2026-10-17), running after the snap on the snapped delta (2026-10-18).
- Old snap APIs were removed, not wrapped (2026-10-17).
- The symmetry axis turns through a `rotate` session about its center, so it meets quarter turns
  and other nodes' angles without Shift and draws the angle readout (2026-10-18).
