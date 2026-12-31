---
packages: [core, geom, guides, path-tools, measure, kernel3d]
---

# 5.18 Snapping

**Snapping** moves a gesture's point onto something worth landing on: a grid line, a ruler guide, a sibling's
edge, an equal gap, a path anchor, a measurement's end, a quarter turn. Every snapping gesture asks the same
pipeline. At press it calls `begin` on the `snap` dep and gets a **session**; each frame it hands the session the
point the dispatcher gave it and uses the point it gets back; on release it calls `end`. The session asks every
**source** for candidates, the **resolver** ranks them together and picks one move, and the marks of what the
result met go to an **outcome store** that the **readout layer** draws. Points are ctx coordinates: world in 2D,
screen in a 3D host.

| Import | Carries | React |
|---|---|---|
| `@weasel-js/core` | The contract (`SnapDep`, `SnapBegin`, `SnapSession`, `SnapSource`, and the rest), the roles, the session helpers, `rotationSnapSource`, `pathSnapSource`, `useSnapSource`, the readout layer, and `<SceneCanvas snap>`. | A required peer. `useSnapSource` and `<SceneCanvas>` need it; the rest does not. |
| `@weasel-js/core/engine` | The types, `SNAP_ROLES`, `SNAP_ROLE_MODS`, `SNAP_ANGLE_STEP`, `SNAP_AXIS_STEP`, `snapMods`, `stepAngles`, `DEFAULT_SNAP_PX`, `createBareSnapSession`, `createSnapOutcomeStore`, and the gather functions, without the 2D stack. | No. |
| `@weasel-js/geom/nd` | The resolver, `resolveSnap`, and the flats it works on. | No. |
| `@weasel-js/geom` | The path-snap index under `pathSnapSource` (`createPathSnapIndex`, `findPathSnap`, `findPathSnaps`, `PATH_SNAP_KINDS`). | No. |
| `@weasel-js/guides` | `gridSnapSource`, `guideSnapSource`, `alignmentSnapSource`, `spacingSnapSource`, and the presets that register them. | A required peer; the sources do not use it. |
| `@weasel-js/path-tools` | `handleSnapSource`, `createHandleSnapExtension`, `createHandleSnapPreset`. | A required peer. |
| `@weasel-js/measure` | `measureEndSource`. | A required peer. |
| `@weasel-js/kernel3d` | `createSnap3dDep`, `boxSnapSource`, `alignPlaneSource`, `groundGridSource`, `projectSnapMarks`. | A required peer. |

Deps in general are [§5.4](04-deps-dependencies.md); modifier roles are [§5.9](09-keys.md); the actions that
snap are ongoing actions, [§5.7](07-ongoing-actions.md); handles and chrome are
[§5.15](15-affordances-and-chrome.md); picking is [§5.16](16-picking.md). The readout is a render layer
([§4.5](../04-drawing/05-render-layers-and-slots.md)); reach is measured through the view
([§4.7](../04-drawing/07-the-view.md)); flats are geometry ([§2.1](../02-foundations/01-geometry.md)). Grids and
guides as placement aids are [§6.11](../06-editing/11-placement-aids.md), measuring is
[§6.12](../06-editing/12-measuring.md), path editing is [§6.8](../06-editing/08-paths.md),
moving and transforming are [§6.2](../06-editing/02-transforming.md), and 3D is
[§10.1](../10-other-spaces/01-3d.md). The guide teaches snapping in
[Chapter 19](../../19-snapping-guides-and-measuring.md).

## The model

A gesture's raw move from the press is `δ₀` (`delta0`). The session looks for a move `δ` near it.

**Probes** (`SnapProbeAt`, `{ id, at, role }`) are points on the subject that should land on something. A source
names the roles it matches in `roles` and is never offered a probe of another. `ProbeRole` is
`'origin' | 'box' | 'geometry' | 'pointer' | 'anchor'`. A 2D session builds them at press:

| Gesture | Probes, by id and role |
|---|---|
| `point` | `pointer` (`'pointer'`) at the press. |
| `move` | `origin:<id>` (`'origin'`) for each subject, read through the `OriginProjection`; `anchor:<id>:<i>` (`'anchor'`) for each declared anchor; `box.min`, `box.center`, `box.max` (`'box'`) on the subjects' union drawn box, stroke included; `geometry` (`'geometry'`). |
| `resize` | `pointer` at the dragged corner or edge midpoint, and `'box'` probes at the dragged corner or at both ends of the dragged edge. With no box to resize, `pointer` at the press. |
| `rotate`, `handle` | None: an angle has its own path (see [Angles](#angles)). |

When a source answering the gesture matches `'geometry'`, the probe uses the subject's own snap target
nearest the press within reach, such as an anchor, midpoint, or crossing. If no target qualifies, it uses
the nearest outline point within reach. If neither qualifies or no source matches, it sits at the press.

A **locus** (`Locus<P>`, `{ at, dirs, span? }`) is where a target lets a probe be: `at` plus any combination of
`dirs`. No dirs is a point, one a line, two a plane. `span` gives one interval per dir, in multiples of it, for a
segment or a bounded face; a result outside it fails. A **candidate** (`SourceCandidate`) is one locus offered for
one probe. Since a move shifts every probe by the same `δ`, each candidate holds `δ` to an affine subspace whose
codimension is the locus's.

**The input subspace `H`** is where `δ` stays whatever is snapped (`inputFlat`), decided in this order:

| When | `H` |
|---|---|
| The request gives `along` | The line through the press along it, whatever is held. |
| A resize with an edge handle (one axis `'free'`) | The handle's axis, in the box's frame. |
| `snap.constrain` held, `constrain: 'axis'` | The line through the press at the nearest multiple of `SNAP_AXIS_STEP` (45°). |
| `snap.constrain` held, `constrain: 'aspect'` on a resize | The box's diagonal from the fixed corner to the dragged one. |
| `snap.constrain` held, `constrain: { step }` | The line through `origin` (default the press) at the nearest multiple of `step`. |
| Otherwise | The whole plane. |

Snapping inside `H` is an intersection, so a constraint and a snap never disagree: a line held to 15° lands where
that line meets a guide.

## Ranking

`resolveSnap` combines candidates in reach, each adding a constraint, up to the dimension of `H`, and keeps the
best combination by these keys:

1. **Required first.** When any combination can include a `required` candidate, the best of those wins. A required
   candidate is met whatever its reach.
2. **Target-tier codimension.** How much of `H` the `target`-tier members pin. A source is a `target` (default)
   or a `fallback`; a fallback holds only axes no target claims, and never displaces a target in reach.
3. **Codimension within `H`.** A point beats a line, and a line beats nothing. Two lines through different
   probes combine, which is how x aligns to one shape while y aligns to another.
4. **Screen displacement**, smaller first: the largest distance any member's probe moves from where `δ₀`, held to
   `H`, put it. Distances within `1e-9` px tie.
5. **Order.** Candidates are numbered in source order, then in each source's yield order; the combination whose
   lowest numbers come first wins.

Reach is in screen pixels. A candidate is in reach when its solution moves its probe no further on screen than
its `reachPx`; a target's reach is measured where the targets alone put the probe, so a fallback's pull on other
axes never carries it out. Each probe keeps its 24 nearest in-reach candidates (`poolSize`), and every required
one. A member redundant with the rest is pruned, so it neither shows in `members` nor decides a tie.

A candidate with `holds(delta)` is asked at the resolved move; one that answers `false` is dropped and the move
resolved again (`resolveHolding`), as `spacingSnapSource` drops an equal gap another axis's snap carries the box
away from.

The marks drawn are every in-reach candidate the result meets (`satisfied`), not only the winning combination's:
when three siblings share the edge you landed on, all three lines show. Repeats are drawn once.

## Modifier roles

Every snapping action declares the roles in its `modifierRoles`, so a binding can remap them ([§5.9](09-keys.md)):

| Role | Default | Meaning |
|---|---|---|
| `snap.suspend` | Ctrl | No source answers; `H` still applies. |
| `snap.constrain` | Shift | Builds `H` from the request's `constrain`: the angle step, the axis lock, the aspect lock. |

| Name | Is |
|---|---|
| `SNAP_ROLES` | The two roles, to spread into an action's `modifierRoles`. |
| `SNAP_ROLE_MODS` | The `SNAP_ROLES` keys a snapping action's drag binding lets be held from the press. |
| `snapMods(ctx)` | The `SnapMods` held in `ctx`: `{ suspend, constrain }`. |
| `SNAP_ANGLE_STEP` | π/12, 15°: the step Shift holds a line, a measurement, a rotate, or a symmetry axis to. |
| `SNAP_AXIS_STEP` | π/4, 45°: the step of an `'axis'` lock, and of Shift on a pen handle. |
| `stepAngles(theta, step)` | The multiples of `step` either side of `theta` and the nearest. Throws a `RangeError` unless `step` is finite and nonzero. |

Path edit's anchor and handle drag (`EDIT_ANCHORS_ROLES`) declares only `snap.constrain`: on a handle, Ctrl holds
the length. An anchor drag still reads `snap.suspend` at Ctrl.

## The dep and the session

```ts
interface SnapDep { begin(req: SnapBegin): SnapSession }
interface SnapSession {
  at(p: WorldPoint, mods: SnapMods): SnapOutcome;
  angle(theta: number, mods: SnapMods): { theta: number; marks: readonly SnapMark[] };
  end(): void;
}
```

An action declares `snap` in its `requires`. With no `snap` dep the action uses its point as it is, or holds it to
`H` through `createBareSnapSession(req)`, a session no source answers.

| `SnapBegin` field | Default | Meaning |
|---|---|---|
| `gesture` | required | `SnapGesture`: `'point' | 'move' | 'resize' | 'rotate' | 'handle'`. `'handle'` is an angle about an anchor and asks only sources that name it. |
| `press` | required | Where the gesture began. |
| `ids` | none | The subject; its geometry offers no targets. |
| `exclude` | `ids` | Nodes that offer no targets, subtrees included. A clone passes none, so the copy can line up with its source. |
| `parent` | none | Where a subject not yet in the scene lands: an insert's container. |
| `handle`, `box` | none; the subject's drawn box | Resize: the sides the drag pins, and the `SnapResizeBox` (`{ bounds, toWorld? }`, in its own frame) they belong to. |
| `pivot`, `theta0` | `press`, 0 | Rotate and handle: the point the angle turns about, and the angle at press. |
| `reachRad` | none | Angle gestures: reach in radians, in place of px through the press radius. Overrides every source's `reachPx` and is not capped. |
| `origin` | none | Point gestures: the fixed end of what is drawn. Tangent and perpendicular targets are measured from it, a step turns about it, and no point target on it is offered. |
| `also` | none | `SnapGeometry`, `{ paths?, anchors? }`: geometry in no node, such as the still parts of a path being edited. |
| `constrain` | none | `SnapConstrain`: `{ step }` in radians (finite and nonzero, or the gesture throws), `'axis'`, or `'aspect'`. |
| `along` | none | Move: the one direction the subject moves in, two numbers in 2D or three in 3D. |
| `plane` | none | `() => PlaneMap | null`: the parallax plane the points are in, read each frame. |
| `viewId` | the dep's | The view whose camera a host with several casts through. |
| `sources` | none | Sources asked for this gesture only, after the canvas's, under the same ranking. 2D only. |
| `omit` | none | Ids of sources this gesture skips: listed, registered, or a canvas default. |

`SnapMods` is `{ suspend, constrain, hold? }`; `hold`, for angle gestures, keeps the angle at `theta0`. A
`SnapOutcome` is `{ point, held, marks, landing? }`: `held` says some target holds the point, and `landing` is the
host's exact reading of where the subject landed (a 3D host's world point), valid for that `point` only.

`at` and `angle` write the marks to the store each frame, and `end` clears them. Two sources asked by one
gesture sharing an id throw when the session is built (`assertSnapSourceIds`): one would silently replace the
other.

| Helper | Does |
|---|---|
| `createLazySnapSession(dep, req)` | A session that calls `begin` on its first `at` or `angle`, so a press that never moves reads nothing of the scene. Null without a dep. The move and the clone use it. |
| `pointSnap()` | A drawing tool's point-by-point snapping: `place(dep, p, mods, origin?)` runs a one-frame `point` session, `trail(dep, p, viewId, origin?, mods?)` keeps one open for the cursor, at the zoom of the view the pointer is in (`viewId`, null for the surface's own), while `dep`, `viewId`, and `origin` stand, snapping with `mods` held (none by default), and `stop()` ends it. |
| `createSpanSnap(dep, constrain?, common?)` | A two-point gesture (a line, a measurement, a box): `start`, `carry`, `end`, `anchor`, `startHeld`, `landingAt(endpoint, p)`, `close`. Pass `'start'` or `'end'` to get that endpoint’s host landing when it last snapped to `p`. The end's session has the snapped start as its `origin`, and `end(p, mods, about)` turns one end about another point, leaving the start as it was; a new `constrain` value, or a new `parent` from `common`, reopens it. `common` (`parent`) goes into every request. |
| `createSnapReach2d(reachPx, pxPerUnit?)` | The reach fields of `SnapCollect` for a 2D host of its own, or a test that calls `collect`. |
| `createPointerSnapSession(req, { sources, view, reachPx?, store? })` | A session for a host with no scene: a `point` gesture's pointer is snapped, and every gesture is held to `H`. |
| `gatherSnapCandidates`, `resolveHolding`, `resolvedSnapMarks`, `snapSourcesFor` | The parts of a host's own session over `resolveSnap`: ask the sources, resolve without members that do not hold, read the marks, and filter sources by gesture. |

## Writing a source

```ts
interface SnapSource<P = Point> {
  id: string;
  tier?: SnapTier;                 // 'target' (default) | 'fallback'
  reachPx?: number;                // overrides the canvas's reach
  roles: readonly ProbeRole[];
  gestures?: readonly SnapGesture[];  // default: 'point', 'move', 'resize'
  collect(q: SnapCollect<P>): Iterable<SourceCandidate<P>>;
  angles?(q: AngleCollect): Iterable<AngleCandidate>;
}
```

`collect` runs once a frame, and only when some probe matches `roles`. What it yields for a probe it was not
offered is dropped.

| `SnapCollect` field | Meaning |
|---|---|
| `gesture` | The gesture asking. |
| `probes` | The probes of this source's roles, where `δ₀` puts them. A probe at `at` lands at `at - delta0 + delta`. |
| `delta0` | The unsnapped move. |
| `pointer` | Where the pointer is, unsnapped. Absent in a host that does not say. |
| `box`, `boxAt(delta)` | Move and resize: the subject's drawn box, stroke included, at `δ₀`, and where another move puts it. |
| `sides` | Resize: the `SnapSide`s (`{ axis, side, rate }`) of `box` the drag moves; a turned box's extent moves off its axis. |
| `drawnBox(id)` | Another node's box, measured as `box` is. |
| `ids`, `parent` | The subject; for a gesture with none, the container its node lands in. |
| `exclude` | Nodes that offer no targets. |
| `origin`, `also` | From the request. |
| `reachPx` | The reach that applies to this source, in screen px. |
| `reachBounds(probe)` | A `SnapExtent` (`{ min, max }`) holding everywhere the probe can land within reach: to query an index with, or to test a line or plane against. Sides may be infinite, and `min` is past `max` when nothing is in reach. |
| `inReach(probe, target)` | Whether a target, a point or a `SnapExtent`, is where the probe could land within reach. |
| `drawnAs(id)` | The level-of-detail rung the gesture's view draws a node at: `'box'` for its pose box in place of its geometry, `null` for one not drawn. Absent with no level of detail. |
| `drawnGeneration` | Moves when an answer of `drawnAs` may have. |
| `scene` | Absent in a host with no 2D scene. |
| `frameOf(id)` | A node's own frame (`SnapFrame`, `toWorld` and `toLocal`); undefined for a node with no box. |
| `plane` | The parallax plane the probes are in; a target the camera draws is carried into it. |

| `SourceCandidate` field | Meaning |
|---|---|
| `probe` | The id of a probe the source was offered. |
| `locus` | Where the probe may land. |
| `required` | The result must meet one required candidate, whatever its reach. |
| `mark` | `SnapMarks`, or `(delta) => SnapMarks` so the mark sits where the probe landed. Drawn when the result meets the candidate. |
| `holds` | `(delta) => boolean`, asked at the resolved move; `false` drops the candidate and resolves again. |

A `SnapMark` is in world coordinates: `{ kind: 'point', at, glyph, label?, color? }`, `{ kind: 'line', from,
to, color? }`, or `{ kind: 'gap' | 'distance', from, to, value, color? }`.

Rules a source follows:

- **Cull by reach.** Yield only what `q.inReach` or `q.reachBounds` takes in. The resolver drops the rest anyway;
  culling is for cost. Ask them of the locus itself, not of geometry it was derived from: in 3D they hold a probe to
  the plane or line the gesture moves it on. Both may take in a little more than the reach, never less.
- **Offer only what is drawn.** Skip a node `q.drawnAs?.(id) === null`, and key targets kept between frames on
  `drawnGeneration` too.
- **Assume no order.** A source does not know what else is registered and cannot win by running first.
- **Re-solve curves each frame.** A target that depends on the probe (nearest on a stroke, a tangent) is a point
  locus for the probe's current position.

## Shipped sources

| Source | Package | Id | Tier | Roles | Gestures | Offers |
|---|---|---|---|---|---|---|
| `rotationSnapSource()` | core | `'rotation'` | target | none | `rotate` | Every quarter turn, and the world rotation of every other visible node that can turn. |
| `pathSnapSource(opts)` | core | `'path-snap'` | target | `pointer`, `geometry` | default | A point for each path target in reach; `nearest` only when no other kind is. |
| `measureEndSource(opts)` | measure | `'measure-ends'` | target | `pointer` | default | The ends of every shown measurement not hidden or excluded, marked `center`. |
| `gridSnapSource(opts)` | guides | `'grid'` | fallback, reach `Infinity` | `box`, `origin`, `pointer`, `anchor` | default | The grid line either side of each probe on each axis. |
| `guideSnapSource(opts)` | guides | `'guides'` | target | `box`, `pointer` | default | Each ruler guide in reach as a line, read every frame; a guide whose id is excluded offers nothing. No mark. |
| `alignmentSnapSource(opts)` | guides | `'alignment'` | target | `box`, `pointer` | default | Siblings' edges and centers as lines, and an optional page box's. |
| `spacingSnapSource(opts)` | guides | `'spacing'` | target | `box` | `move`, `resize` | Positions repeating a gap already between siblings, or centering between two. |
| `handleSnapSource(opts)` | path-tools | `'handle'` | target | none | `handle` | A handle's angle steps, and the line through its anchor's other handle. |
| `boxSnapSource(world)` | kernel3d | `'box'` | target | `geometry`, `pointer` | default | 3D boxes' corners and centers, edges as segments, faces as bounded planes. |
| `alignPlaneSource(world)` | kernel3d | `'align-plane'` | target | `box`, `pointer` | default | Planes through each box's min, center, and max on every axis. |
| `groundGridSource(opts)` | kernel3d | `'ground-grid'` | fallback, reach `Infinity` | `pointer`, `geometry` | default | Ground grid lines either side of a probe on the ground. |

**`pathSnapSource`**: `only` (default every kind in `PATH_SNAP_KINDS`: `anchor`, `center`, `intersection`,
`tangent`, `perpendicular`, `midpoint`, `extremum`, `quadrant`, `nearest`), `kinds` (a `Partial<Record<PathSnapKind,
boolean>>`; a kind not named is on), and `reachPx`. Tangent and perpendicular targets need the request's `origin`.
Each hit is marked with its kind's glyph and label.

**`gridSnapSource`**: `spacing` (one rule or one per axis, in `unitSystem`'s units), `origin` (default `(0, 0)`, or a
function of the request, for a lattice picked by where the subject is),
`unitSystem`, `scopes` (snap on the lattice of the unit scope the subject sits in), `gridOf` (a container's own
grid, which its children snap on in its frame), and `id`. It lines up the drawn box; a subject with snap anchors
lands those instead; on a turned or skewed container's lattice, which no world-axis box lines up with, it lands
the pose origin. Subjects spread over containers snap on the lattice they all run, and on none where those differ.
An insert snaps on the lattice of its `parent`.

**`guideSnapSource`**: `getGuides` (read every frame), `id`, `reachPx`.

**`alignmentSnapSource`**: `page` (a box, or a function returning one, in the camera's world), `getCandidates`
(lines in place of the siblings'), `filter` (a `TargetFilter` narrowing the siblings), `color`, `id`, `reachPx`.
The subject's siblings are the targets; a point gesture's are the scene's visible top-level nodes. On a resize only
the box probes are used. A met line's mark runs from where the subject lands to the farthest sibling on it.

**`spacingSnapSource`**: `getTargets` (boxes in place of the siblings'), `filter`, `color`, `id`, `reachPx`. A
resize moves only the sides it drags; on a turned box, the sides of its axis-aligned extent. A met offer marks every
gap of that size where the box lands, its own included, and does not hold where the box has no such gap.

**`handleSnapSource`** and **`createHandleSnapExtension`** take `HandleSnapOptions`, or a thunk read every move
whose null leaves the handle unsnapped: `angleStep` (default 45°; 0 or non-finite leaves only the opposite handle),
`reachRad` (default 6°, read once as the drag starts), and `opposite` (default `true`). The opposite handle's
angles are yielded first, so they win a tie with a step. The extension runs a `'handle'` session about the anchor
and keeps the handle's length; a held angle lock holds the angle. `createHandleSnapPreset(options)` registers
both, and `handleSnapPreset` is it with the defaults.

## Configuring a canvas { .react }

Every `<SceneCanvas>` provides the `snap` dep (a 2D session over its scene, measured through its `drawnBoxes`), the
`snapReadout` dep, and the readout layer.

| `SceneCanvasSnap` field | Default | Meaning |
|---|---|---|
| `sources` | none | Sources asked ahead of the presets' `snapSources` and any `useSnapSource`. |
| `enabled` | `true` | `false` treats every frame as though `snap.suspend` were held; Shift's constraints still apply. Read frame by frame. |
| `omit` | none | Canvas defaults to leave out: `'rotation'`, `'path-snap'`. |
| `reachPx` | the kit setting `targets.snapPx` | The reach of a source that sets none, in screen px. |
| `originProjection` | `AUTO_ORIGIN_PROJECTION` | How a pose's origin is read, for the `origin` probe. |
| `anchors` | none | `SnapAnchors`, `(id) => readonly Point[] | null | undefined`: points of a node a move snaps, in its own box frame. Read once when a move begins; each becomes an `'anchor'` probe. |
| `readout` | `true` | Whether the canvas draws the marks. With `false` they are still written to the `snapReadout` store. |
| `readoutStyle` | see [The readout](#the-readout) | `SnapReadoutStyle`: the readout's defaults. |

Sources are asked in this order: `snap.sources`, then each feature preset's `snapSources`, then those
`useSnapSource(source)` adds from components under the canvas, in mount order, then the canvas defaults. Two of the
listed ones sharing an id throw when a gesture begins. The defaults give way to a listed source with their id or to
`omit`:

| Default | Id |
|---|---|
| `rotationSnapSource()` | `'rotation'` |
| `pathSnapSource({ only: ['anchor'] })`, for `point` gestures only | `'path-snap'` |

`useSnapSource` throws outside a `<SceneCanvas>`; pass it a stable object, since a new one each render registers it
again. Presets that carry sources: guides' `createGridPreset` (its `snap` option, or `false`) and
`createSpacingHintsPreset` (`spacing`, default `true`; `align`, default `false`; given an `id`, its sources are
`<id>.spacing` and `<id>.alignment`), and path-tools' `createHandleSnapPreset`.

The kit setting `targets.snapPx` ("Snap reach") defaults to `DEFAULT_SNAP_PX` (8) and ranges 0 to 48 in steps
of 0.5.

## Angles

A rotate, a handle drag, and anything else that calls `angle` run the same resolver in one dimension: `δ` is an
angle in radians about `pivot`, and targets are angles, compared round the circle so a whole turn of one is the same
target.

- **Reach.** A source's px reach is turned into radians through the press's screen distance from the pivot, capped
  at 30°. `reachRad` replaces it, uncapped. With the press on the pivot, only a required angle can win.
- **Shift.** With `constrain: { step }` and `snap.constrain` held, the steps either side of the angle are required
  candidates. `'axis'` and `'aspect'` do nothing here.
- **Ctrl.** `suspend` drops the sources' angles and keeps the steps.
- **Hold.** `mods.hold` keeps `theta0`, and asks no step or source.
- **Marks.** A candidate with no `mark` draws a ray from the pivot out to the press radius, labeled in degrees.

A source offers angles from `angles(q)`, yielding `AngleCandidate`s (`{ angle, required?, mark? }`), and must list
`'rotate'` or `'handle'` in `gestures`. `AngleCollect` carries `pivot`, `press`, `theta0`, `theta`, `ids`,
`exclude`, `mods`, `also`, `scene`, and `rotationOf(id)`, a node's world rotation, undefined for one that cannot
turn.

## The resolver

`@weasel-js/geom/nd` is pure and dimension-free: every point is a `Vec` (`readonly number[]`) and every locus a
`Flat` (`{ at, dirs }`, the affine subspace `at + span(dirs)`).

```ts
function resolveSnap<M>(problem: SnapProblem<M>): SnapResolution<M>
```

| `SnapProblem` field | Default | Meaning |
|---|---|---|
| `probes` | required | `SnapProbe`s, `{ id, at, role }`. |
| `input` | required | `H`, a flat in δ-space. |
| `delta0` | required | The unsnapped move. |
| `candidates` | required | `SnapCandidate<M>`s: `probe`, `locus`, `span?`, `source`, `order`, `tier`, `reachPx`, `required?`, `mark?` (opaque). |
| `toScreen(world)` | required | World to screen px. A non-finite result puts that position out of reach. |
| `poolSize` | 24 | Candidates kept per probe, nearest first, besides required ones. |
| `tolerance` | `1e-6` | World distance that counts as on a locus. |

| `SnapResolution` field | Meaning |
|---|---|
| `delta` | The chosen move; with nothing met, the point of `H` nearest `delta0` on screen. |
| `members` | The winning combination. |
| `satisfied` | Every in-reach candidate the result meets: the ones whose marks show. |
| `codim` | How many dimensions of `H` the result pins. |

Distances are measured on screen: where the view scales its axes apart, nearest points are taken in that metric.

| Function | Answers |
|---|---|
| `nearestOnFlat(f, p)` | The point of `f` nearest `p`. |
| `nearestInSpan(f, p, span?)` | The same, held to `span`'s ranges; a dir with no range is unbounded. |
| `nearestBetweenFlats(a, b)` | `{ onA, onB }`, the nearest pair; one of many for parallel flats. |
| `intersectFlats(a, b, eps?)` | `a ∩ b`, or null when they miss by more than `eps` (default `1e-6`). |
| `flatDim(f)` | The dimension of `f`; zero and repeated dirs add nothing. |
| `stepLine(about, toward, basis, step)` | The line through `about` at the multiple of `step` nearest the direction to `toward`, measured in the plane `basis` spans: a constrained gesture's `H` in any dimension. Throws a `RangeError` for a zero or non-finite `step`. |

## The readout

`createSnapReadoutLayer(store, style?)` is the screen-space render layer (id `'snap-readout'`, always on) that draws
every mark in a `SnapOutcomeStore` and repaints when it changes. `<SceneCanvas>` mounts one in the `snapReadout`
slot, laid over the selection chrome and the anchor overlay.

| `SnapReadoutStyle` field | Default | Used for |
|---|---|---|
| `color` | `'#e8742c'` | Points, lines, and their labels. |
| `gapColor` | `'#3aa0ff'` | Gap and distance marks. |
| `lineWidth` | 1 | Stroke width in screen px. |

A mark's own `color` wins. A point mark draws its `glyph` (a path-snap kind's; an unknown name draws as
`anchor`) with `label` beside it. A gap or distance is a segment ticked at both ends with its `value`, rounded, on a
pill at its middle. `tickedSegment`, `pillCommands`, and `measuredSegmentCommands` are those pieces, in screen px;
an `along` axis passed last to either segment builder says which way one of no length runs.

`createSnapOutcomeStore()` is `{ get, held, writer, subscribe }`. Each writer takes `store.writer()`, a
`SnapOutcomeWriter`: `write(marks, held)` sets both in one change and one notification, claiming the store on the
first write, and `end()` leaves it, uncovering the writer beneath; ending twice, or before any write, does nothing.
The store shows the newest writer's outcome, and writing an empty, unheld outcome over the same notifies no one.
The `snapReadout` dep (`SnapReadoutDep`, `{ store }`) is the canvas's store, so other writers share the readout:
guides' Alt-hover `createDistanceReadoutContribution` writes there, unheld. `held()` says whether a snap holds the
gesture in flight, a grid line that draws no mark included: true on the frame a target takes hold and false on the
frame it lets go or the gesture ends. A subscriber listening for a snap taking hold reads it rather than marks
appearing, which another writer can cause.

The debug overlay's `snap` feature records every candidate of the last frame where it would put its probe, marked
accepted when the result met it ([§4.13](../04-drawing/13-the-debug-overlay.md)).

## 3D

kernel3d runs the same sources contract and resolver over `Vec3`.

```ts
function createSnap3dDep(world: World3d<TData, TLayer>, opts?: Snap3dOptions): SnapDep
```

| `Snap3dOptions` field | Default | Meaning |
|---|---|---|
| `sources` | none | `SnapSource<Vec3>`s in order; two sharing an id throw. With none, only the gesture's own constraint applies. |
| `reachPx` | `targets.snapPx` from `kitSettings`, else `DEFAULT_SNAP_PX` | The reach of a source that sets none. |
| `kitSettings` | none | Where `targets.snapPx` is read, as each gesture begins. |
| `store` | a store of its own | Where the marks go, for the host to draw. |
| `viewId` | the surface's | The view a gesture casts through, unless `SnapBegin.viewId` names one. |

- **Gestures.** A `move` snaps its subject's world box on the plane through the lead node normal to `up`, or along
  `along` on a plane through the box center facing the camera. A `point` snaps the pointer on the ground plane.
  Other gestures pass their input through, and `angle` returns its input.
- **Probes.** A move's box offers its 8 corners and center as `'geometry'` and its min, center, and max as
  `'box'`; a point offers `'pointer'`.
- **Constrain.** `'axis'` holds `δ` to the ground plane's axes and diagonals, and `{ step }` turns about
  `origin`; `'aspect'` does nothing.
- **Sources.** A gesture's `omit` is honored and its `ids` and `parent` reach the sources; its `sources` are 2D,
  are not asked, and warn once in development. A plane candidate parallel to `H` is dropped.
- **Answer.** The session answers with a screen point whose cast lands where the snap put the subject, and with a
  `Landing3d` (`{ from, to }`) as `landing`: the exact world point, taking a target's own coordinate on every axis
  it pins. `translate` and `createInsert3dDep` store it, so a snap to a grid line at 0.5 stores 0.5.

`groundGridSource` takes `step` (world units; one not positive and finite offers no lines) and `world`; it offers
lines only to probes on the ground, and none along an axis where lines a step apart no longer differ.
`projectSnapMarks(marks, viewport)` turns the store's marks into `{ lines: ScreenLine[], points: ScreenPoint[] }`,
clipped to the near and far planes, for a host to draw through its own renderer.

## Read from

`packages/core/src/interactions/actions/depTypes/snapDep.ts`; `packages/core/src/domains/snap/`: `types.ts`, `roles.ts`,
`session2d.ts`, `sceneSession2d.ts`, `lazySession.ts`, `pointerSession.ts`, `pointSnap.ts`, `spanSnap.ts`,
`probes2d.ts`, `inputSubspace.ts`, `gather.ts`, `registry.ts`, `resizeBox.ts`, `angle2d.ts`, `stepAngles.ts`,
`rotationSource.ts`, `outcomeStore.ts`, `marks.ts`, `screen.ts`, `sceneReads.ts`, `debugCandidates.ts`,
`readoutLayer.ts`, `readoutDraw.ts`, and `readoutDep.ts`; `packages/core/src/canvas/deps/snap.ts`,
`packages/core/src/canvas/SceneCanvas/SceneCanvas/useSceneStandardActions.ts`, `SceneCanvasInput.tsx`, and
`useSceneCanvasLayers.ts`; `packages/core/src/domains/paths/pathSnap/pathSnapSource.ts`;
`packages/core/src/kitSettingsSchema.ts`; `packages/core/src/barrel/snap.ts`, `barrel/editingSeams.ts`, and
`import-shims/engine.ts`; `packages/geom/src/snap/`: `resolve.ts`, `flat.ts`, `screenMetric.ts`, `stepLine.ts`,
and `pathSnap.ts`, and `packages/geom/src/nd/index.ts`; `packages/guides/src/sources/`: `grid.ts`, `guides.ts`,
`alignment.ts`, `spacing.ts`, `targets.ts`, and `lines.ts`, `packages/guides/src/grid/preset.ts`, and
`spacingHints/preset.ts`; `packages/path-tools/src/handleSnap/handleSnap.ts`, `featurePresets.ts`, and
`pathEdit/editAnchors/editAnchors.ts`; `packages/measure/src/measureHit.ts`; `packages/kernel3d/src/world/deps.ts` and
`packages/kernel3d/src/snap/`: `session3d.ts`, `sources.ts`, `probes3d.ts`, `plane.ts`, `landing.ts`, and
`marks.ts`; `packages/editing/src/actions/move/dragSnap.ts` (2026-12-12).

Not yet covered here, and still to be read from the source: the path-snap index's internals
(`createPathSnapIndex`, `segmentFeatures.ts`, `quadrants.ts`, and core's `sceneIndex.ts`); kernel3d's box index
(`boxIndex.ts`); how the grid reads unit scopes and container grids (`packages/guides/src/grid/`); and each snapping
action's request, beyond the move's.
