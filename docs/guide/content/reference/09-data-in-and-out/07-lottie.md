---
packages: [lottie]
---

# 9.7 Lottie

`@weasel-js/lottie` reads a Lottie animation, the JSON a Lottie player such as lottie-web plays, and writes one.
Reading gives what `parseSvg` gives for an animated SVG: `SvgNode`s and a clip ([§8.4](../08-motion/04-timelines-and-clips.md))
whose tracks name the nodes they move, so the SVG import's drafting and binding put it in a scene and play it.
Writing takes SVG nodes and a clip that moves them, and answers a Lottie object for `JSON.stringify`.

| Import | Carries | Needs |
|---|---|---|
| `@weasel-js/lottie` | `readLottie`, `writeLottie`, `lottieShapesOf`; the types `LottieImport`, `ReadLottieOptions`, `WriteLottieOptions`, and the Lottie subset the writer writes ([Types](#types)). | Peers `@weasel-js/animator` and `@weasel-js/svg`, neither optional. |

There is no subpath. The package's own code uses no React. `@weasel-js/svg`, a required peer, has `@weasel-js/core`
as a required peer, and core needs React, so an app installing this package has React; §1.2's package map
([§1.2](../01-orientation/02-packages.md)) lists it so.

Neighbors: the clip format, `bindClip`, and nested timelines are [§8.4](../08-motion/04-timelines-and-clips.md);
easings and the animator are [§8.2](../08-motion/02-the-animator.md); pose targets on a scene are
[§8.5](../08-motion/05-animating-a-scene.md). The track names every file clip shares, `svgClipBinder`, and the
animated SVG writers are [§8.11](../08-motion/11-motion-from-files.md); the node model and the static SVG import are
[§9.3](03-svg.md). Diagram files are [§9.8](08-diagram-files.md).

## Reading

```ts
function readLottie(json: unknown, opts?: ReadLottieOptions): LottieImport
```

`json` is a Lottie animation as an object, or its JSON text. Text that is not JSON throws, as `JSON.parse` does,
and JSON that is not an object, such as `null`, throws a `TypeError`.
Every field of the file is optional and checked where it is read. What the import cannot carry
is said through `opts.onWarn`, once per distinct message, and the same strings are in `warnings`.

| `ReadLottieOptions` | Default | Meaning |
|---|---|---|
| `onWarn` | none | `(message: string) => void`, called once for each thing the import cannot carry. |

`LottieImport` extends `ParseResult` ([§9.3](03-svg.md#animation)) with `clip` always set and `fps` added.

| Field | Value |
|---|---|
| `nodes` | The root composition's layers as SVG groups, bottom first: Lottie draws its first layer on top. |
| `warnings` | Every warning, once each, in the order raised. |
| `clip` | `{ version: 1, loop: true, duration, tracks }`, `duration` being `op − ip` frames in ms. |
| `fps` | The file's `fr`. Where it gives none, or one that is not a positive number, 60, with a warning. |
| `animatedShapes` | For each drawn path whose outline or stroke width a track moves, by id, `{ tag: 'path', geometry, matrix }`. Left out where there are none. |
| `animatedTransforms` | For each group a transform track moves, by id, `{ above, own }`: the matrix outside it and its own at rest. Left out where there are none. |
| `viewBox` | `{ x: 0, y: 0, width: w, height: h }`. |
| `width`, `height` | `w` and `h`, 0 where missing. |
| `title` | `nm`, where set. |

### Time

A key at frame `f` sits at `f / fr * 1000` ms. The clip's 0 is the animation's in point `ip`: where `ip` is not 0,
every track goes into one nested timeline track at `at: −ip` frames in ms, so the composition's own frame numbers
stay as written.

A layer exists from its in point to its out point (`ip`, `op`). In the root composition, a layer whose span covers
the root's whole `[ip, op]` adds its tracks as they are. Any other layer, and every layer of a precomposition, puts
its tracks in a nested timeline track ([§8.4](../08-motion/04-timelines-and-clips.md#nested-timelines)) with
`window: [ip, op]` in ms, `label` set to the layer's `nm`, and `shown: '<id>.display'`, which hides the layer's
group outside the window. A missing `ip` is the composition's start (the root's `ip`, 0 in a precomposition), and a
missing `op` an out of `null`, which never closes.

A precomposition layer plays its layers on a clock of their own:

| Layer field | Read as |
|---|---|
| `st`, start time | A nested timeline track at `st` frames in ms. Left out where `st` is 0 and `sr` is 1. |
| `sr`, stretch | Two nested timeline tracks in place of that one, so the clock reads `(t − st) / sr` at every frame `t` the layer is shown, before `st` too. The outer starts at the first of those frames, at a `rate` of `1 / sr` and with a `duration` covering them; the inner's `at` lines its clock up. Below 0 it plays backward. A missing or 0 `sr` is 1. |
| `tm`, time remap | Replaces both: a nested timeline track with a `remap`. `tm` is in seconds of the precomposition. |

How a time remap becomes a `ClipRemap`:

| `tm` | `remap` |
|---|---|
| Not keyed | Frozen at its value: `window: [v, v + 1]`, `curve: { linear: [0, 0] }`, `length: 1`. |
| Keyed, but every key holds one value | Frozen at that value. |
| Two keys | `window` from the first key's value to the last's, `length` the time between them, `curve` the second key's easing. |
| More keys | `window` from the least value to the greatest, `curve: { linear: points }` through every key, a hold two points at one time. A span with an easing has a point at every whole frame, straight between frames, warned. |

A keyed remap's track starts at its first key's time, or a frame before where it jumps there.

### Keyframes and easing

A property is keyed where its `a` is 1 and `k` is a list of keyframes; otherwise `k` is its value. Each keyframe
gives `t` and `s`; a key with no `s` takes the previous key's `e`, as older files write it, and failing that the
last value read. A key whose `t` is not a number, or whose value cannot be read, is dropped.

| Lottie | Clip key |
|---|---|
| A key's `o` and `i` tangents | The easing into the next key: `{ bezier: [o.x, o.y, i.x, i.y] }`. |
| Both handles on the diagonal (`o.x == o.y`, `i.x == i.y`) | No easing: straight. |
| `h: 1` | An end step into the next key, `{ steps: 1 }`. |
| Tangents given per dimension (arrays) | One easing where every dimension eases alike. Otherwise a position or a scale splits into one track per axis, and any other property takes the first dimension's easing, with a warning. |
| A single key | No track: the property holds that value. |
| A first key after 0 | A key added at 0 with the same value, as Lottie holds it. |
| `x`, an expression | Not run. The value under it is read, with a warning. |

### Layers

| `ty` | Layer | Read as |
|---|---|---|
| 4 | Shape | A group holding its shape items ([Shapes](#shapes)). |
| 1 | Solid | A group holding a path, `<id>/solid`: a rect at 0, 0 of `sw` × `sh`, filled `sc` (default `#000000`). |
| 0 | Precomposition | A group holding the layers of the asset `refId` names, read as a composition of their own, ids prefixed `<id>/`. With a `w` and an `h`, they sit in a group clipped to a rect of that size, as lottie-web clips one. |
| 3 | Null | Not drawn. Its transform reaches the layers parented to it. |
| 2, 5, 6, 13, 15 | Image, text, audio, camera, data | Skipped, with a warning naming the type. Any other type likewise. |

A layer with `hd: true` is skipped without a warning. A layer with `td: 1` is a matte for another and is not drawn,
with a warning. Each layer's group takes its id from `nm`, else `layer <ind>`.

**Parenting.** `parent` names another layer by `ind`. Each ancestor's transform wraps the layer's group, outermost
first, its transform groups taking ids from `<id>^<ancestor id>`. A loop of parents stops where it comes back round.

**Opacity.** The layer's `ks.o`, in percent, becomes the group's `opacity` (a fraction) and, where keyed, a track
`<id>.opacity`.

**Warned and drawn without:** masks (a `masksProperties` list that is not empty, unless `hasMask` is `false`), a
track matte (`tt`), and effects (`ef`). A 3D layer (`ddd: 1`) is drawn flat, and a blend mode (`bm`) as normal.
Auto-orient (`ao: 1`) is not carried where the position's x and y move apart.

**Precompositions** that nest deeper than 32, or that name an asset the file does not hold, are skipped with a
warning.

### Transforms

A layer's `ks` and a group's `tr` read alike, as nested SVG groups in the order lottie-web composes them, outermost
first: position, rotation, skew, scale, then the anchor taken away. Each part that moves is a group of its own with
one SVG transform type, an id minted from `<owner>~<part>`, an `animatedTransforms` record, and a track
`<part id>.transform.<type>`. Still parts between two moving ones share one group; an identity is left out.

| Lottie | Part | Track value |
|---|---|---|
| `p`, position | `~p`, `translate` | `[x, y]`. Split into `~x` and `~y` where the file splits it (`s: true`) or eases its axes apart. |
| `r` (or `rz`), rotation | `~r`, `rotate` | `[degrees, 0, 0]`. |
| `sk`, skew, about `sa`, the skew axis | `~sk`, `skewX` | `[−sk]`, between still `rotate(−sa)` and `rotate(sa)`. A moving `sa` holds its first value, warned. |
| `s`, scale, in percent | `~s`, `scale` | `[sx, sy]` as fractions; a missing `y` takes `x`. Split into `~sx` and `~sy` where its axes ease apart. |
| `a`, anchor | `~a`, `translate` | `[−x, −y]`. |
| `o`, opacity | none | The group's own `opacity` and `<id>.opacity`, as for a layer. |

A position or anchor moving along a curve between keys (nonzero `to` or `ti`) keeps it as its clip keys' `handles`,
traveled by distance (`pace: 'stop'`). A layer with `ao: 1` turns along its path on `~p`, `motion`. A
moving part whose first value cannot be inverted (a scale from 0) is laid down at its type's neutral value, and the
track moves it from there on its first frame. A still part that cannot be inverted (a scale of 0 that never moves)
leaves the layer or group out entirely.

### Shapes

A shape layer's items are read as lottie-web reads a group, from its last item to its first. A paint item paints
every shape listed above it in its own group and in the groups nested there; a trim cuts the shapes above it.

| `ty` | Item | Read as |
|---|---|---|
| `sh` | Path | Its bezier (`c`, `v`, `i`, `o`, tangents relative to their vertices) as path data. |
| `rc` | Rectangle | Built from `p`, `s`, and `r` as lottie-web builds it: four vertices with square corners, else eight, the radius capped at half the shorter side. |
| `el` | Ellipse | Four vertices from `p` and `s`. |
| `sr` | Star (`sy: 1`) or polygon (`sy: 2`) | `pt` points from `p`, `r` (degrees), `or`, `ir`, `os`, and `is` (roundness in percent). |
| `gr` | Group | A group node, placed by its `tr` ([Transforms](#transforms)). |
| `fl`, `st` | Fill, stroke | A solid paint ([Paints](#paints)). |
| `gf`, `gs` | Gradient fill, gradient stroke | A linear (`t: 1`) or radial (`t: 2`) gradient in world units. |
| `tm` | Trim | Cuts the stroke of the shapes above it ([Trims](#trims)). |
| `mm`, `rd`, `rp`, `pb`, `tw`, `zz`, `op`, `ms`, `of` | Merge, round corners, repeater, pucker and bloat, twist, zig-zag, offset | Skipped, warned. Any other unknown `ty` likewise. |

An item with `hd: true` is skipped. Built shapes with `d: 3` run the other way round from the same first vertex.
Every segment is written as a cubic, quarter circles with lottie-web's `0.5519`, so two outlines with one vertex
count interpolate.

**Leaves.** Each paint becomes one path node per group holding shapes it paints, its path data the shapes it reaches
joined into one. Inside a group, paints reaching in from enclosing groups draw first, then the group's own items,
bottom first. A paint's first leaf takes the paint's id; a leaf in a later group takes `<paint id>@<group id>`.
A fill with `r: 2` is even-odd.

**Moving outlines.** A path whose bezier is keyed, or a built shape whose parameters are, becomes a track
`<leaf id>.d` with `interpolate: 'svg-path'`, recorded in `animatedShapes`. One whose first key draws nothing is
laid down as the first key that draws, and its track shows nothing until then. Shapes joined into one leaf, or
parameters of one built shape, that move apart are keyed wherever any of them is. A span keeps one easing where that
says exactly what each does: they share it, and the outline runs straight between its ends, as it does for a
position, an ellipse's or a rectangle's size, and a corner radius its size does not cap. Any other span is keyed at
every whole frame, straight between frames, with a warning. A hold, or two keys at one time, stays a jump. A key cannot morph from
one with another vertex count, or from an open path to a closed one, and jumps halfway, warned unless it is held.

### Paints

A paint item's tracks name the paint's id, and each leaf it paints names that id in `animatedFrom`, so one track
reaches every leaf.

| Lottie | Read as | Track |
|---|---|---|
| `c`, color, `[r, g, b]` in 0..1 | A solid `#rrggbb` | `<id>.fill` or `<id>.stroke`, `[r, g, b, 1]` |
| `o`, opacity, in percent | The paint's `opacity`, a fraction | `<id>.fill-opacity` or `<id>.stroke-opacity` |
| `w`, stroke width, default 1 | `stroke.width` | `<id>.stroke-width`, on the first leaf the stroke paints only; a later leaf warns |
| `lc`, `lj` | Cap and join: 1 butt or miter, 2 round, 3 square or bevel. Missing, round. | |
| `ml2`, else `ml` | `miterLimit`, default 4 | Held at its first value, warned where `ml2` moves |
| `d`, dashes | `dash` from the lengths, `dashOffset` from the `o` entry | Held at their first values, warned where they move |
| `g`, gradient stops | `g.p` color stops of offset, r, g, b, then opacity stops of offset, alpha, merged on every offset | Held at the first value, warned where `g`, `s`, or `e` moves |
| `s`, `e` of a gradient | Linear: from and to. Radial: center at `s`, radius the distance to `e`. | |
| `h`, a radial gradient's highlight | Centered, warned where not 0 | |

### Trims

A trim item's `s` and `e` (percent, defaults 0 and 100) and `o` (degrees, default 0) become a stroke's trim edges,
as fractions: `edge / 100 + o / 360`. The lesser edge is the start at every time, as lottie-web draws from one to the
other; edges that cross as they move are keyed at each key and each crossing, and at every whole frame of a span where they
ease apart, warned. Moving edges
are tracks `<leaf id>.trim.start` and `<leaf id>.trim.end`; a trim other than 0..1 sets `stroke.trim`. Bind them with
`svgClipBinder`'s `trims` option ([§8.11](../08-motion/11-motion-from-files.md#playing-what-was-read)).

| Not carried | Becomes |
|---|---|
| A moving `o` | Held at its first value. |
| Several trims over one shape | The innermost cuts. |
| `m` other than 2 over several shapes (each trimmed on its own) | Trimmed as one path. |
| Shapes in one leaf cut by different trims | Each cut as the first is. |
| A trim past the path's end | Cut off at the end. |
| A trimmed fill | Filled whole. |

### Ids and pruning

Every id is minted from a name: a layer's `nm`, a group's or item's `nm` under `<group id>/`, else its type and
index. A dot becomes `_`, since a track names its node `<id>.<property>`; an id already taken gets `#2`, `#3`, and
on. After reading, tracks naming a node that draws nothing, and nested tracks left empty by that, are pruned, and so
are `animatedShapes` and `animatedTransforms` entries.

A group that fades over more than one leaf fades each leaf on its own, warned: where they overlap they show through
each other.

## Writing

```ts
function writeLottie(nodes: SvgNode[], clip: Clip, opts?: WriteLottieOptions): LottieAnimation
```

`nodes` are SVG nodes ([§9.3](03-svg.md)) and `clip` a clip whose tracks name them `<id>.<property>`. The answer is a
plain `LottieAnimation` object, version `5.12.0`; neither argument is changed. It does not throw on what it cannot
write: each such thing is said once through `opts.onWarn` and skipped.

| `WriteLottieOptions` | Default | Meaning |
|---|---|---|
| `fps` | `60` | Frames a second. A key at `t` ms is written at frame `t / 1000 * fps`. |
| `viewBox` | `svgBoundsOf(nodes)` | The canvas, in the nodes' coordinates. The animation's `w` and `h` are its size rounded up, and every layer is placed at `[−x, −y]`. |
| `onWarn` | none | Called once for each thing the animation cannot carry. |

The animation runs from frame 0 to `op`, the clip's duration in frames, at least 1. The duration is the clip's
`duration`, else its last key's time.

### Layers

Each drawn path node is one shape layer (`ty: 4`), named for the node's id, else `path <n>`. Layers are listed in
reverse document order, since Lottie draws its first layer on top. A hidden node, and everything under a hidden
group, is left out.

- **Geometry is baked where the transform keeps its shape.** The path's own `rotation` about its box's center is
  applied to its outline, which `lottieShapesOf` writes as one bezier per subpath, and so is every group transform
  above it that turns, moves and scales evenly; the layer and group transforms are then identities apart from the
  layer's position. A transform that scales unevenly or skews is not baked: the path stays in its own coordinates and
  its group's `tr` carries the transform (position, rotation, a skew along x, and scale), so its stroke and its trim,
  measured along the path as SVG's `pathLength` measures it, follow the transform as SVG's do. A path's `frame` is
  one such transform, its path and stroke taken into the frame first (`framedContentOf`).
- **The stroke width scales with a baked transform**, by the square root of its area scale, and with a carried one
  through the group's `tr`. A width kept on screen (`{ px }`) is written as one that scales, warned; under a carried
  transform it is written at the mean scale, warned again.
- **Paints** are solid only: a color with its alpha, the paint's opacity, and, for a stroke, the stroke's opacity
  folded into the item's `o` in percent. Cap, join, and `miterLimit` (default 4) carry over; an even-odd polygon fill
  writes `r: 2`.
- **Group opacity** multiplies into each path's layer opacity, warned where the group holds more than one path.
- **One group or two.** A path with a trim (a trim track, or a stroke with its own `trim`) is written as a group
  holding its shapes, stroke, and trim, above a second group holding its shapes and fill, so the trim does not cut
  the fill. Any other path is one group of shapes, stroke, and fill.

| Not written | Warning |
|---|---|
| Text and image nodes | Skipped. |
| A group's clip path | Its content is written unclipped. |
| Gradient fills and strokes, and colors it cannot read | Skipped. |
| Dashes, markers, a varying width, a stroke alignment other than center | The stroke is written without them. |

### Tracks

Only sampled tracks are written; event and nested timeline tracks are skipped with one warning. Of those, only these
are written, and only on a path:

| Track | Lottie |
|---|---|
| `<id>.opacity` | The layer's `ks.o`, the value times any group opacity above it, in percent. |
| `<id>.trim.start`, `<id>.trim.end` | A trim (`tm`, `m: 2`) of the stroke, fractions written in percent, the subpaths laid end to end and trimmed as one. An edge with no track rests where the stroke's own trim puts it. |

A track on any other property, on a node that is not a path, or on an id no node has is skipped, warned. So are
keys outside `0..duration`, a track holding a value that is not a number, and trim tracks on a path with no stroke.
A transform track is skipped: the writer bakes geometry and keys nothing but opacity and trims.

**Trims that cross.** lottie-web swaps `s` and `e` where `s > e` and draws the span between them, where SVG draws
nothing. A trim that never moves and is empty is written with `s = e`. One whose edges cross at any whole frame or
key is warned.

**Looping.** Lottie has no field for how often an animation plays, and players loop by default, so a clip whose
`loop` is not `true` is written anyway, warned.

### Keyframes

A track becomes a keyed scalar `{ a: 1, k }`; a track of one key, or a clip of no duration, a held value
`{ a: 0, k }`. Each keyframe is `{ t, s: [value] }` with frame and value rounded, and carries the easing into the
next key:

| Clip easing into the next key | Keyframe |
|---|---|
| None (straight) | `o: { x: [0], y: [0] }`, `i: { x: [1], y: [1] }`. |
| A bezier | Its control points as `o` and `i`. |
| An end step of 1, or a next key at the same time (a jump) | `h: 1`. |
| `easeInBounce`, `easeOutBounce`, `easeInOutBounce` | Split exactly into bezier keyframes. |
| Any other (steps, `linear()` points, a named curve) | Keyframes inserted along the curve that trace it. |

The last keyframe has no tangents. Consecutive keys at one time with one value are written once.

### `lottieShapesOf`

```ts
function lottieShapesOf(path: Path): LottieBezier[]
```

A weasel `Path` ([§2.1](../02-foundations/01-geometry.md)) as Lottie beziers, one per subpath, every segment a
cubic: a quadratic is raised to one, and a straight segment has zero tangents. A closed subpath lists one vertex per
segment, and its closing edge is the bezier's own; an open one adds its end point. Tangents are relative to their
vertices, and every number is rounded.

## Types

Every type the package exports. The `Lottie…` types describe the subset `writeLottie` writes, not every file
`readLottie` accepts.

| Type | Shape |
|---|---|
| `LottieImport` | Extends `ParseResult` with `clip: Clip` and `fps: number`. |
| `ReadLottieOptions` | `{ onWarn? }`. |
| `WriteLottieOptions` | `{ fps?, onWarn?, viewBox?: Rect }`. |
| `LottieAnimation` | `{ v: '5.12.0', fr, ip, op, w, h, ddd: 0, assets: [], layers: LottieShapeLayer[] }`. |
| `LottieShapeLayer` | `{ ddd: 0, ind, ty: 4, nm, sr: 1, ks: LottieTransform, ao: 0, shapes: LottieGroup[], ip, op, st: 0, bm: 0 }`, drawn from frame `ip` to `op`. |
| `LottieGroup` | `{ ty: 'gr', nm?, it: LottieShapeItem[] }`, ending with its `tr`. |
| `LottieShapeItem` | `LottiePath`, `LottieFill`, `LottieStroke`, `LottieTrim`, or `LottieGroupTransform`. |
| `LottiePath` | `{ ty: 'sh', nm?, ks: LottieStatic<LottieBezier> }`. |
| `LottieFill` | `{ ty: 'fl', c, o: LottieScalar, r: 1 or 2 }`: color `[r, g, b, a]` in 0..1; `r` 1 nonzero, 2 even-odd. |
| `LottieStroke` | `{ ty: 'st', c, o, w, lc, lj, ml }`: `lc` 1 butt, 2 round, 3 square; `lj` 1 miter, 2 round, 3 bevel. |
| `LottieTrim` | `{ ty: 'tm', s, e, o, m: 2 }`, edges in percent. |
| `LottieGroupTransform` | `LottieTransform & { ty: 'tr' }`. |
| `LottieTransform` | `{ a, p, s, r, o }`: anchor, position, scale, rotation held still; opacity a `LottieScalar`. |
| `LottieBezier` | `{ c: boolean, v, i, o }`: closed, vertices, in and out tangents as `LottiePoint[]`. |
| `LottieScalar` | `LottieStatic<number>`, or `{ a: 1, k: LottieKeyframe[] }`. |
| `LottieStatic<T>` | `{ a: 0, k: T }`, a value held throughout. |
| `LottieKeyframe` | `{ t, s: [number], h?: 1, o?, i? }`; `o` and `i` are `{ x: [number], y: [number] }`, as CSS `cubic-bezier` gives them. |
| `LottiePoint` | `[number, number]`. |

## Read from

`packages/lottie/package.json` and `README.md`; in `packages/lottie/src/`: `index.ts`, `types.ts`, `read.ts`,
`keyframes.ts`, `shape.ts`, `write.ts`, `play.fixture.ts`, and `read/`: `context.ts`, `json.ts`, `keys.ts`,
`layers.ts`, `transform.ts`, `shapes.ts`, `styles.ts`, and `geometry.ts`; in `packages/svg/src/`: `animate/plan.ts`
(`planClip`, what the Lottie format carries) and `animate/easing.ts` (`lottieTangentsOf`, `exactPointsOf`); and the
manifests of `packages/animator` and `packages/svg` for the peers (2026-12-13).

Not yet covered here, and still to be read from the source: how `svgClipBinder` lowers the read tracks onto a
scene's poses (`packages/svg/src/binder/smilBinder.ts` and its siblings), and how `trimEdgesOf` resolves a stroke's own trim
to the fractions the writer rests on (`packages/svg/src/animate/trim.ts`).
