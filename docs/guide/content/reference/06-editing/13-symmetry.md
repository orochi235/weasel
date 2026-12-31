---
packages: [symmetry, core]
---

# 6.13 Symmetry

A **symmetry group** is a group node whose `copiesFromPose` draws its children again, mirrored, turned, or
repeated about a **center**. The copies are paint, not nodes, so every edit to a child reaches every copy.
`@weasel-js/symmetry` ships the group and the kinds of copy it draws, the seventeen wallpaper groups as presets, a
controller that edits groups and puts new shapes into one, a guide layer whose handles drag the center and the
axis, a bake that turns the copies into real nodes, and a prefs group for an app's settings.

| Import | Carries | React |
|---|---|---|
| `@weasel-js/symmetry` | The kinds (`SymmetrySpec`, `SYMMETRY_KINDS`, `symmetryTransforms`, `mirrorAcross`, `turnAbout`, `DEFAULT_SYMMETRY`); wallpaper (`WALLPAPER_GROUPS`, `wallpaperSpec`, `latticePoints`, `wallpaperLattice`, `MAX_WALLPAPER_COPIES`); the group (`symmetryGroupSpec`, `symmetryCopies`, `symmetryRegistry`, `symmetryOf`, `editSymmetries`, and their readers); the controller (`createSymmetry`); the guide (`createSymmetryGuideLayer`, `guideHandles`, `createSymmetryHandleAction`, `symmetryHandleChange`); the bake (`bakeSymmetry`, `carryPose`); and the settings (`symmetrySchema`, `symmetrySpecFor`). | None. |
| `@weasel-js/symmetry/react` | `useSymmetrySession` and its types. | `react` (`>=18`), an optional peer the root does not need. |

Both paths peer on `@weasel-js/core` and `@weasel-js/geom`. The package's tier is `plugin`.

Geometry and affines are [§2.1](../02-foundations/01-geometry.md); nodes, [§3.2](../03-the-scene/02-nodes.md);
the tree, [§3.3](../03-the-scene/03-the-tree.md); derived nodes,
[§3.7](../03-the-scene/07-derived-nodes.md); copies and `copiesWithin`,
[§3.8](../03-the-scene/08-what-a-container-does-for-its-children.md#copies); ops,
[§3.12](../03-the-scene/12-changing-a-scene.md); editing sessions,
[§3.17](../03-the-scene/17-editing-sessions.md). Actions are [§5.3](../05-input/03-actions.md); presets,
[§5.14](../05-input/14-presets.md); handles and chrome, [§5.15](../05-input/15-affordances-and-chrome.md);
picking, [§5.16](../05-input/16-picking.md). Selecting is [§6.1](01-selecting.md); path edit,
[§6.8](08-paths.md#path-edit); guides and smart guides, [§6.11](11-placement-aids.md); rigging,
[§6.14](14-rigging.md).

## Wiring

| Piece | Install | Brings |
|---|---|---|
| `symmetryRegistry` | `createScene({ registry })`, merged with your own | The keys groups save under. Without it a group still draws, but `toJSON` refuses the scene. |
| `createSymmetry(scene, opts?)` | Once per scene | A `SymmetryController`. |
| `controller.contribution` | `<SceneCanvas ambient={[…]}>` | The guide layer, its handle drag, and the `insertInto` and `pathSymmetry` deps. |
| `useSymmetrySession(scene, spec, page)` | A component over the canvas | A controller, plus live symmetry as an on/off session. |

## A symmetry group

A symmetry group is a `group` node whose `copiesFromPose` is `symmetryCopies` and whose `data` is a
`SymmetryGroupData`, `{ symmetry: SymmetrySpec }`. Its pose is a `SymmetryPose`, a `Rect`, and its center is that
rect's middle; a new group is posed as a zero-size rect at the center. The children are real nodes that the group
holds like any group; the copies follow each child's pose and data on every render.

| Function | Answers |
|---|---|
| `symmetryGroupSpec(opts)` | The `scene.add` spec for a new, empty group: `kind: 'group'`, `pose: poseAtCenter(opts.center)`, `data.symmetry` the defaults with `opts.symmetry` spread over them, and `copiesFromPose: symmetryCopies`. `opts` is `SymmetryGroupOptions`: `layer` and `center` required; `symmetry`, `id`, `parent`, and `index` optional. `center` is stored as given, in the parent's coordinates. |
| `isSymmetryGroup(scene, id)` | Whether `id` names a group whose `copiesFromPose` is `symmetryCopies` itself. `false` for `null` or `undefined`. |
| `symmetryGroupOf(scene, id)` | The nearest symmetry group holding `id`, `id` itself when it is one, or `null`. |
| `symmetryOf(scene, id)` | A `SymmetryReading`, or `null` when `id` is not a group. |
| `symmetrySpecOf(data)` | The spec `data.symmetry` holds, repaired (below). |
| `centerOfPose(pose)` | `{ x: x + width / 2, y: y + height / 2 }`, a missing field read as 0. |
| `poseAtCenter(c)` | `{ x: c.x, y: c.y, width: 0, height: 0 }`. |
| `editSymmetries(scene, id)` | The group's point group (below) in its frame, as world affines, or `[]` when `id` is not a group. |

| `SymmetryReading` field | Meaning |
|---|---|
| `spec` | `symmetrySpecOf(node.data)`. |
| `center` | The world point the copies turn and reflect about, read from the shown world pose, so a scroll moves it. |
| `frame` | The linear part (`PoseLinear`) of the frame the group draws in, its own and its containers' turn, mirror, scale, or skew. Absent when there is none. The spec's angles and distances are measured in it. |

**Repair.** `symmetrySpecOf` starts from `DEFAULT_SYMMETRY` and keeps each stored field whose type matches the
default's. `glideRows` is kept only when it is a boolean. A `kind` or `cell` the table does not name, or an
`extent` that is not four numbers, falls back to the default. Fields the default lacks are dropped from the answer;
the controller's writes keep them in `data` (see [The controller](#the-controller)).

**Frames.** `symmetryCopies(pose, node)` builds the kind's affines about the pose's center, then conjugates each by
the pose's frame about that center. A turned, mirrored, or scaled group, or one inside such a container, turns,
mirrors, or scales the whole drawing, axes and steps included. A singular frame leaves the affines as built.

**Saving.** `symmetryRegistry` registers `symmetryCopies` under `SYMMETRY_COPIES_KEY`
(`'weasel-symmetry:copies'`) and core's `clipNothing` under `SYMMETRY_CLIP_KEY` (`'weasel-symmetry:no-clip'`), so a
save naming either loads. Because a loaded group gets the same function back, `isSymmetryGroup` recognizes it.

**Copies on a canvas.** Rendering, picking, content bounds, and SVG export honor copies as
[§3.8](../03-the-scene/08-what-a-container-does-for-its-children.md#copies) describes. A click on a copy picks the
child it copies: the point query's `inCopy(m)` carries the press into the copy's source frame
([§5.16](../05-input/16-picking.md#the-walk)). A copy that collapses to a line or a point paints nothing and is not
picked.

## Kinds

`SymmetryKind` is `'mirror' | 'both' | 'point' | 'radial' | 'kaleidoscope' | 'repeat' | 'wallpaper'`.
`SYMMETRY_KINDS` holds a `SymmetryKindDef` for each: `label`, `transforms(spec, c)`, and `pointGroup(spec, c)`.
`symmetryTransforms(spec, center)` is `SYMMETRY_KINDS[spec.kind].transforms`: the copies as world affines, the
original not among them. A copy whose affine is not finite is not drawn.

| Kind | Label | Copies about center `c` | Count |
|---|---|---|---|
| `mirror` | Mirror | The reflection across the axis at `angle`. | 1 |
| `both` | Both axes | Reflections across `angle` and `angle + π/2`, and the half turn. | 3 |
| `point` | Point | The half turn. | 1 |
| `radial` | Radial | Turns by `2πk/n`, `k` from 1 to `n − 1`. | `n − 1` |
| `kaleidoscope` | Kaleidoscope | Those turns, and reflections across `angle + πk/n`, `k` from 0 to `n − 1`. | `2n − 1` |
| `repeat` | Repeat | Translations by `k · spacing` along `angle`, `k` from 1. With `glide`, each odd `k` also reflects across the axis through `c`. | `round(count) − 1`, at most `MAX_WALLPAPER_COPIES` |
| `wallpaper` | Wallpaper | The cell at every lattice point (below). | At most `MAX_WALLPAPER_COPIES` |

`n` is the wedge count: `round(count)`, held between 1 and 2048 (half of `MAX_WALLPAPER_COPIES`), and 1 for a count
that is not a number. A new kind is one row of the table the group, the guide, and the controls all read.

**Point group.** `pointGroup` answers the copies that turn or reflect about the center: every copy for the first
five kinds, the cell's copies for `wallpaper`, and none for `repeat`. It is a finite group, so a path can be its own
image under it; `editSymmetries` reads it.

| Function | Answers |
|---|---|
| `mirrorAcross(c, angle)` | The reflection across the line through `c` at `angle`. |
| `turnAbout(c, angle)` | The rotation by `angle` about `c`. |

Both clean entries within 1e-12 of 0 to exact 0, so a quarter-turn axis does not leave rounding in mirrored
coordinates.

### `SymmetrySpec`

Each kind reads only the fields it needs, so switching kind keeps the rest. Angles are radians measured from +x
toward +y, clockwise on screen; distances are world units in the group's frame.

| Field | Default (`DEFAULT_SYMMETRY`) | Meaning |
|---|---|---|
| `kind` | `'mirror'` | |
| `angle` | `VERTICAL_AXIS` (`π/2`) | The mirror axis; the first of `both`'s axes and of a kaleidoscope's mirrors; the direction a repeat or a wallpaper's row steps in. `HORIZONTAL_AXIS` is 0. A vertical axis mirrors left and right. |
| `count` | 6 | Wedges for `radial` and `kaleidoscope` and for a wallpaper cell of either; places along the line, original included, for `repeat`. |
| `spacing` | 120 | Distance from one repeat to the next, and between lattice points along a row. |
| `glide` | `false` | `repeat`: every other place is mirrored across its line. `wallpaper`: every other column is mirrored across the row it steps along. |
| `glideRows` | absent | `wallpaper`: the glide mirrors every other row instead of every other column. pgg and p4g need it. |
| `cell` | `'none'` | `wallpaper`: what each lattice point draws about itself, a `WallpaperCell`: `'none'`, `'mirror'`, `'both'`, `'point'`, `'radial'`, or `'kaleidoscope'`. |
| `cellAngle` | 0 | `wallpaper`: how far the cell's axis turns from `angle`. |
| `rowAngle` | `π/2` | `wallpaper`: angle from `angle` to the direction one row steps to the next. |
| `rowSpacing` | 120 | `wallpaper`: distance between rows along `rowAngle`. |
| `extent` | `{ x: -360, y: -240, width: 720, height: 480 }` | `wallpaper`: the box, a `SymmetryExtent` relative to the center, the lattice fills. |

`DEFAULT_SYMMETRY` and its `extent` are frozen; `symmetryGroupSpec` and `symmetrySpecOf` copy them.

### Wallpaper

A wallpaper draws its cell (the identity plus the cell kind's copies, its axis at `angle + cellAngle`) at each
lattice point inside `extent`. Lattice point `(i, j)` sits at `i · spacing` along `angle` plus `j · rowSpacing`
along `angle + rowAngle`, from the center. The original's cell is drawn wherever the original is, even when the
home point falls outside the extent. Past `MAX_WALLPAPER_COPIES` (4096) copies, the lattice points nearest the
center are kept.

| Function | Answers |
|---|---|
| `latticePoints(spec, limit?)` | `LatticePoint[]` (`{ i, j, x, y }`, offsets from the center) inside the extent, rows in order and steps in order along each. Empty when the axes are parallel or a spacing is 0. At most `limit` (default `MAX_WALLPAPER_COPIES + 1`), the nearest the center kept, a tie at the cut keeping the earlier. An extent with a negative width or height is the same box given from its far corner. |
| `wallpaperLattice(spec, center)` | The lattice points the wallpaper actually draws a cell at, after the copy limit is shared out over the cell. |
| `wallpaperSpec(name, spacing)` | The `Partial<SymmetrySpec>` that makes group `name`: `kind: 'wallpaper'`, `cell`, `count` when the preset sets one, `cellAngle`, `glide`, `glideRows`, `spacing`, `rowAngle`, and `rowSpacing = spacing · rowRatio`. `angle` and `extent` are left alone; spread it over the current spec. |

`WALLPAPER_GROUPS` maps each `WallpaperGroup` name, in crystallographic short notation, to a `WallpaperPreset`:

| Lattice | `rowAngle`, `rowRatio` | Groups (cell, extras) |
|---|---|---|
| Oblique | `5π/12`, 0.8 | p1 (`none`), p2 (`point`) |
| Rectangle | `π/2`, 0.75 | pm (`mirror`), pg (`none`, glide), pmm (`both`), pmg (`point`, glide) |
| Centered | `atan2(0.8, 0.5)`, `hypot(0.5, 0.8)` | cm (`mirror`), pgg (`point`, glide, `glideRows`), cmm (`both`) |
| Square | `π/2`, 1 | p4 (`radial` 4), p4m (`kaleidoscope` 4) |
| Centered square | `π/4`, `√½` | p4g (`radial` 4, glide, `glideRows`) |
| Hexagon | `π/3`, 1 | p3 (`radial` 3), p3m1 (`kaleidoscope` 3, `cellAngle: π/2`), p31m (`kaleidoscope` 3), p6 (`radial` 6), p6m (`kaleidoscope` 6) |

## The controller

`createSymmetry(scene, opts?)` answers a `SymmetryController`. It holds which group is **active**, the one whose
guide shows, and whether new shapes are drawn into it. Every center it reads or takes is a world point in the group's layer, wherever its parent puts it.
`opts.guide` is the guide's style (below).

| Member | Does |
|---|---|
| `scene` | The scene it was made over. |
| `active()` | The active group, or `null`; `null` once that group is gone, after an undone create say. |
| `setActive(id)` | Sets it and notifies. |
| `drawsInto()` | Whether new shapes go into the active group. `true` until set. |
| `setDrawsInto(on)` | Sets it. Off, a shape lands where it would with no symmetry, and the active group keeps its guide and handles. |
| `subscribe(listener)` | Hears a change of the active group or of anything about it, undo and redo included. While anyone listens it listens to the scene and its scroll. |
| `create({ center, symmetry?, layer?, parent? })` | Adds an empty group, one undo step, and makes it active. `layer` defaults to the parent’s layer or the top-level insertion layer. `center` is stored under `parent`; under a singular frame it is stored as given. Answers the id. |
| `read(id)` | `symmetryOf(scene, id)`. |
| `update(id, change, label?)` | Applies a `SymmetryChange` as one undo step, labeled `'Change symmetry'` by default. |
| `preview(id, change)` | Shows an ephemeral drag frame. Pass `null` to release the preview. |
| `bake(id)` | `bakeSymmetry(scene, id)`. |
| `contribution` | The canvas entry, built once. |

A `SymmetryChange` is `{ spec?: Partial<SymmetrySpec>; center?: Point }`. Rules for a write:

- **Nothing on a non-group.** An id that is not a symmetry group writes nothing.
- **The spec merges.** `change.spec` is spread over the stored spec, so fields this version does not read stay as
  the file had them. It is written only when the repaired result differs.
- **A center move keeps the contents put.** The group's pose moves to the new center, and in a scene that
  composes frames every node in its frame is re-stored where it drew; a locked node is moved too, since staying put
  is not an edit of it. A center stays put if its parent frame is singular or moving it would displace its contents.

### The contribution

`contribution` is a `SurfaceContribution` with id `'weasel-symmetry'` and `eligibility: { claimed:
[SYMMETRY_GUIDE_ID] }`, so its bindings hear only presses the guide layer claims. Attaching registers the guide layer
and requests a redraw.

| Dep | Answers |
|---|---|
| `insertInto` | The active group while `drawsInto()` holds, else whatever answered below it. Every shape a tool draws, and every dropped image or text, lands in the active group then; this wins over an entered group. |
| `pathSymmetry` | For a path inside a symmetry group, `editSymmetries` of the nearest group holding it; for any other path, whatever answered below, or `[]`. |

| Binding id | Gesture | Action |
|---|---|---|
| `weasel-symmetry.drag` | `drag` on a guide handle, any modifiers | `symmetry.dragHandle` |
| `weasel-symmetry.pointerDown` | `pointerDown` on `affordance:layer:weasel-symmetry-guide`, any modifiers | `symmetry.grabHandle`, which does nothing |
| `weasel-symmetry.click` | `click` on the same, any modifiers | `symmetry.grabHandle` |

A handle's claim bars every other binding for the whole press, so the pointer-down and a click that never becomes a
drag are bound to a no-op rather than falling through.

## Editing through copies

**Picking.** A click on a copy picks the child it copies ([A symmetry group](#a-symmetry-group)), so selection,
transforms, and style act on the real node and every copy follows.

**Path edits stay symmetric.** Path edit asks the `pathSymmetry` dep once per press for the path being edited.
path-tools' `editedPathSymmetries(dep, id, set)` keeps only the transforms the path is already its own image under,
paired anchor to anchor by geom's `anchorSymmetries`, within a tolerance of `max(1e-3, m · 2^-21)` where `m` is the
largest coordinate in the path. Under those, every image of a dragged anchor or handle follows it, and an anchor a
transform fixes stays where that transform allows: one on a mirror axis slides along it, one at a center of
rotation stays put. The actions that honor it are the anchor and handle drag (`editAnchors`), the anchor nudge,
anchor fields, segment bend, and the poise handles' scale and equalize. A weighted drag from a path-edit extension
moves no images. A path whose shape is not symmetric under a transform is edited freely; a repeat's point group is
empty, so a path in a repeat is never held. Path edit itself is [§6.8](08-paths.md#path-edit).

## The guide

`createSymmetryGuideLayer(source, style?)` answers a screen-space render layer, id `SYMMETRY_GUIDE_ID`
(`'weasel-symmetry-guide'`), label `'Symmetry guide'`. The controller's contribution builds one over the active
group. `source` is a `SymmetryGuideSource`: `current()` answers `{ group, spec, center, reach?, locked?, frame? }` or
`null`, and `subscribe`. The layer draws:

- every mirror line through the center, across the canvas (for a wallpaper, the cell's);
- a half spoke per wedge of `radial`, faint;
- for `repeat`, a faint half line along the step and a dot at each place;
- for `wallpaper`, the extent outlined in a 4 px dash and a dot at each lattice point, faint;
- the handles, and a line from the center to each non-center handle.

A `locked` group's guide draws its lines and no handles, and its hit test answers nothing; the controller marks a
locked active group so.

| `SymmetryGuideStyle` field | Default | Meaning |
|---|---|---|
| `color` | `'rgba(0, 140, 255, 0.9)'` | Mirror lines, the angle line, the handles' outline, and the center's fill. |
| `faintColor` | `'rgba(0, 140, 255, 0.35)'` | Spokes, repeat ticks, lattice, and step and row lines. |
| `handleRadiusPx` | 5 | Handle radius; the center is 1 px larger. |
| `hitRadiusPx` | 9 | How far from a handle a press still takes it. |
| `knobDistancePx` | 64 | The least distance from the center to the angle knob. |

### Handles

`SymmetryHandle` is `'center' | 'angle' | 'step' | 'row'`. `guideHandles(spec, center, view, knobPx, reach = 0,
clearPx = 0, frame?)` answers `{ handle, at }[]` in screen pixels, topmost first:

| Handle | Shown for | Sits at | Cursor |
|---|---|---|---|
| `center` | Every kind | The center. | `move` |
| `row` | `wallpaper` | `rowSpacing` along `angle + rowAngle`. | `grab` |
| `step` | `repeat`, `wallpaper` | `spacing` along `angle`. | `grab` |
| `angle` | `mirror`, `both`, `kaleidoscope` | Along `angle`, `knobPx` out, or further when the contents reach past it. | `grab` |

The **knob clears the contents**: when `reach`, the world distance from the center to the farthest corner of
anything the group draws, puts the knob on a shape, it moves out until a circle of twice `clearPx` about it clears
that reach as drawn, at any zoom on either axis. A handle whose position is not finite is left out. The hit test
takes the nearest handle within `hitRadiusPx`, the one drawn on top on a tie, and claims the press with `strength:
'exclusive'`, the handle's cursor, and a `SymmetryHandlePress` (`{ handle, group }`) as the payload. The press
arrives under the affordance kind `SYMMETRY_HANDLE_KIND`, `'layer:weasel-symmetry-guide'`.

### The handle drag

`createSymmetryHandleAction(ctrl)` answers the ongoing action `SYMMETRY_HANDLE_ACTION_ID`
(`'symmetry.dragHandle'`), label `'Move symmetry guide'`, requiring `snap` and declaring `SNAP_ROLES`. It refuses
(an empty handle) without a press payload, on a group that is gone, or on one locked since the press.

| Handle | Sets | Snaps through |
|---|---|---|
| `center` | The center, moved by the pointer's offset | A `point` session pressed at the center. |
| `angle` | `angle` | A `rotate` session about the center; `snap.constrain` (Shift) holds 15° steps (`SNAP_ANGLE_STEP`). |
| `step` | `angle` and `spacing` | The same. |
| `row` | `rowAngle` (from `angle`) and `rowSpacing` | The same, with Shift's steps measured from the step axis. |

`symmetryHandleChange(press, origin, from, to, snap)` computes one frame's `SymmetryChange` from where the press
began; `snap` is a `SymmetryHandleSnap`, `{ point(p), angle(theta) }`. Angles and spacings are converted into the
group's frame, so a turned, mirrored, or scaled group keeps the knob under the pointer. A spacing is at least 1. A
pointer back on its press point answers the group's own values, not the pressed point's. Without a `snap` dep
nothing snaps.

Each drag frame uses the same scene overrides as `ctrl.preview` and leaves the stored symmetry settings and poses alone. Release
drops the preview. A commit writes the fields still current as one undo step labeled `'Move symmetry guide'`.
Edits made during the drag survive cancellation, and edits made after the last preview take precedence on commit.

## Baking

`bakeSymmetry(scene, id, label = 'Bake symmetry')` replaces the group with a plain group holding its children and a
real node for every copy, as one undo step, and answers a `BakeResult`: `{ group, skipped }`. It answers `null` when
`id` is not a symmetry group. It throws, changing nothing, when the group, a group holding it, or its layer is
locked, or when a node would sit in a singular frame under the plain group.

- **Nested copiers first.** Any node inside that draws copies, symmetry or not, is baked first, so copies hold real
  nodes for its copies too.
- **The plain group** goes at the old group's index under the same parent, with its data less `symmetry` and its
  stated fields less `clip`, deriving its pose from its children (`unionOfChildren`). Its `layout` is not carried.
- **Copies** keep each node's kind, data, stated fields, and derivations. Each pose is carried from where it shows
  through the copy's affine by `carryPose`, a scroll's offset taken back out. A copy of a locked node is locked once
  its children are in. A derivation from an id list follows the copied sources when all are copied. If any source
  stays outside the copy, the bake stores the carried pose and any derived path as ordinary geometry.
- **Skipped**, kept in place but not copied: a leaf whose pose is not a box, and a node on another parallax plane
  than the group.
- **Clipping.** A group that clips (`clip` or `clipFromPose`) bakes each instance, the originals and every copy,
  into a group of its own at the group's pose carried through that copy, clipping as the group did.
- Every node stays where it drew, in a scene that composes frames; anything that derived from the old group is
  pointed at the plain one.

`carryPose(pose, m)` answers a `BoxPose` (`x`, `y`, `width`, `height`, optional `rotation` and `transform`) of the
same size, centered where `m` takes its center, with a frame that is `m`'s turn or mirror composed with the pose's
own. A result with no turn writes only a `transform`, and none when it is the identity; otherwise it writes a
`rotation`, plus a `transform` for what is left (a mirror or an existing skew). Rounding within 1e-12 of an integer
or of 0 is cleaned away, so no `-0` or near-zero cosine reaches a saved pose.

## Settings and sessions

`symmetrySchema` is a prefs group titled `'Symmetry'` with one field, `axis`, an enum of `SymmetryAxis`:
`'vertical'` (the default), `'horizontal'`, or `'both'`. `SymmetrySettings` is its values. Whether drawing goes
into a group is not a setting but a mode the app holds. `symmetrySpecFor(axis)` answers the kind and angle an axis
draws into:

| `axis` | `kind` | `angle` |
|---|---|---|
| `'vertical'` | `mirror` | `VERTICAL_AXIS` |
| `'horizontal'` | `mirror` | `HORIZONTAL_AXIS` |
| `'both'` | `both` | `HORIZONTAL_AXIS` |

### `useSymmetrySession` { .react }

`useSymmetrySession(scene, spec, page)` turns live symmetry on and off as session state, which undo and redo never
move. `spec` is `Pick<SymmetrySpec, 'kind' | 'angle'>`, compared by those two fields, so a fresh object with equal
values changes nothing. `page` is a `SymmetrySessionPage`, `{ id?, x?, y?, width, height }`; a `PlacedPage` is one.
It answers a `SymmetrySession`:

| Field | Meaning |
|---|---|
| `controller` | A controller over `scene`, made once per scene. Mount its `contribution`. |
| `held` | The group being drawn into, or `null` while off. |
| `toggle()` | Off when on. When off, holds the scene's first top-level symmetry group (at the root or directly under a page), or creates one at the page's center, under the page's node when `page.id` names a page, with `spec`. |

While on, the held group is the controller's active group, and a change of `spec` updates its kind and angle as
an undo step. The session turns off when the group leaves the scene: an undo past its creation, a delete of it or
its page, or the scene replaced. Turning off stops drawing into the group; its copies stay.

## Read from

`packages/symmetry/package.json`; `packages/symmetry/src/`: `index.ts`, `kinds.ts`, `wallpaper.ts`, `group.ts`,
`frames.ts`, `carry.ts`, `bake.ts`, `bakeCopies.ts`, `controller.ts`, `guide.ts`, `handleDrag.ts`, `settings.ts`,
`useSymmetrySession.ts`, and `react.ts`; in core, `interactions/actions/depTypes/insertDeps.ts` (`PathSymmetryDep`,
`InsertIntoDep`), `interactions/actions/depTypes/engineDeps.ts`, `canvas/deps/enteredGroup.ts`, and
`canvas/SceneCanvas/scenePointQuery.ts` (`inCopy`); in path-tools, `pathEdit/editAnchors/symmetry.ts` and the
`pathSymmetry` readers in `pathEdit/editAnchors/editAnchors.ts`, `pathEdit/anchorNudge.ts`,
`pathEdit/anchorFields.ts`, `pathEdit/bendSegment.ts`, and `poise/poiseHandles.ts`; in geom,
`paths/anchorSymmetry.ts` (2026-12-13).
