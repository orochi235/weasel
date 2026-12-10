# lottie — blind review findings

## A layer's start time (`st`) is not applied to the layer's own keys, only to a precomposition's inner layers
- where: packages/lottie/src/read/layers.ts:150 (compOf), packages/lottie/src/read/layers.ts:57 (remapped)
- scenario: lottie-web reads every keyframed property of a layer at `comp.renderedFrame - layer.st` (`offsetTime = elem.data.st` in its keyframed properties). A shape layer slid along the AE timeline exports `st: 30, ip: 30` with its position keyed at `t: 0..20`; lottie-web plays that motion over comp frames 30..50. `compOf` puts the layer's transform, opacity, shape and style tracks on the composition clock unshifted, so the import plays the motion at frames 0..20 (hidden by the window), and the layer appears at frame 30 already at its final value. The same holds for a precomposition layer's own transform and opacity tracks (only `inner.tracks` go through `started`), and for a time remap's keys, which `remapped` places at `first.t` without adding `st`. The module doc even says "a layer's own keys are on its composition's clock", which is only true when `st` is 0.
- evidence: read (code); lottie-web behavior from its source as I recall it
- severity: medium
- fix: packages/lottie/src/read/layers.ts
- size: function
- cause: st offset applied to precomp inner tracks only
- confidence: likely

## An animated trim whose start passes its end draws nothing, where lottie-web swaps the edges; no warning
- where: packages/lottie/src/read/shapes.ts:89 (trimFor)
- scenario: a common "draw off" or reverse-reveal keys the trim start from 100 to 0 with the end held at 0 (or keys start past end for part of the clip). lottie-web draws from the lesser edge to the greater, so the stroke reveals. The import swaps only the rest values (`Math.min/Math.max`). The `trim.start` and `trim.end` tracks are pushed unswapped, so for every frame where start > end the SVG trim draws nothing. The static case warns when the trim wraps. The moving case gets no warning, though `writeLottie`'s `trimOf` detects and warns about exactly this crossover in the other direction.
- evidence: read
- severity: medium
- fix: packages/lottie/src/read/shapes.ts
- size: function
- cause: edge swap done on rest values only
- confidence: sure

## A trim with no `m` field is read as "trimmed as one path", where lottie-web trims each shape on its own
- where: packages/lottie/src/read/shapes.ts:44 (readTrim)
- scenario: `together: item.m !== 1` makes a missing `m` count as m=2 (individually, laid end to end). lottie-web treats anything but 2 as simultaneous (each shape trimmed on its own). A trim item without `m` over two shapes is cut as one joined path and the "trims each of its shapes on its own" warning is suppressed. The check should be `item.m === 2`.
- evidence: read
- severity: low
- size: line
- cause: inverted default for trim mode
- confidence: likely

## A precomposition layer's `w`/`h` clip is neither carried nor warned
- where: packages/lottie/src/read/layers.ts:111 (contentOf)
- scenario: lottie-web clips a precomposition layer's content to its `w` × `h` box. A precomp whose inner layers extend or slide past that box (a common wipe or masked reveal) draws in full in the import, and `onWarn` says nothing, though `readLottie` promises a warning for each thing it cannot carry. `RawLayer` does not even type `w`/`h`.
- evidence: read
- severity: low
- fix: packages/lottie/src/read/layers.ts, packages/lottie/src/read/json.ts
- size: line
- cause: unhandled precomp clip
- confidence: likely

## A shape group that draws nothing still leaves its moving transforms in `animatedTransforms`
- where: packages/lottie/src/read/shapes.ts:126 (groupOf)
- scenario: `groupOf` runs `chainOf` before it knows whether the group has children. For a group whose `tr` moves but whose items draw nothing (only hidden shapes, or a path with no paint), `chainOf` records each moving part in `ctx.transforms` and pushes its track. `pruned` later drops the tracks, but the records stay. `readLottie` then returns `animatedTransforms` naming nodes that exist nowhere in `nodes`, and returns it at all when every such record is orphaned.
- evidence: read
- severity: low
- fix: packages/lottie/src/read/shapes.ts, packages/lottie/src/read.ts
- size: function
- cause: transform recorded before emptiness check
- confidence: sure

## Files read
packages/lottie/src/index.ts
packages/lottie/src/keyframes.ts
packages/lottie/src/play.fixture.ts
packages/lottie/src/read.ts
packages/lottie/src/read/context.ts
packages/lottie/src/read/geometry.ts
packages/lottie/src/read/json.ts
packages/lottie/src/read/keys.ts
packages/lottie/src/read/layers.ts
packages/lottie/src/read/shapes.ts
packages/lottie/src/read/styles.ts
packages/lottie/src/read/transform.ts
packages/lottie/src/shape.ts
packages/lottie/src/types.ts
packages/lottie/src/write.ts

<!-- done: 5 findings, files read: 15 -->
