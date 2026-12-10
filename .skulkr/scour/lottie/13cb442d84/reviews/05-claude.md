# lottie audit findings

## A layer's start time (`st`) is not applied to its own keys, only to a precomposition's children
- where: packages/lottie/src/read/layers.ts:155 (compOf), also :63 (started), :70 (remapped)
- scenario: lottie-web reads every layer property at `comp frame − st` (`KeyframedValueProperty.offsetTime = elem.data.st`): a layer's transform, opacity, shape keys, and a precomp layer's `tm`. A shape layer with `st: 15`, `ip: 15`, position keyed at frames 0→30 moves over comp frames 15–45 in lottie-web. The import pushes its tracks unshifted, so it moves over frames 0–30: it is already half-way when it appears at frame 15. The same goes for a null parent's keys, which `chainOf` pushes to the composition's tracks unshifted, for a precomp layer's own transform, and for its time remap (`remapped` puts the timeline `at: first.t`, not `st + first.t`). Only precomposition children get the offset, through `started`. The module doc says "a layer's own keys are on its composition's clock", which is the wrong model. AE exports set `st` whenever a layer is slid in time, so ordinary files hit this.
- evidence: read (lottie-web behavior from its source, recalled; not run here)
- severity: high
- fix: packages/lottie/src/read/layers.ts
- size: function
- cause: layer-local time offset applied only to precomp children
- confidence: likely

## A keyed trim's tracks keep start > end while its rest value swaps them
- where: packages/lottie/src/read/shapes.ts:96 (trimFor)
- scenario: the rest trim is `{ start: min(s, e), end: max(s, e) }`, following lottie-web, which draws between the lesser and greater edge. The `trim.start` and `trim.end` tracks carry the raw `s` and `e` values unswapped. Take a stroke with `s` keyed 100→0 and `e` held at 0. Lottie draws the span between them throughout. The node is laid down showing 0..1, but once the clip plays, trim.start = 1 > trim.end = 0, so it draws nothing until `s` falls. Nothing warns. The same question gets two answers: the rest value swaps, the tracks don't. The writer warns in the opposite direction (write.ts trimOf).
- evidence: read
- severity: medium
- fix: packages/lottie/src/read/shapes.ts
- size: function
- cause: edge swap applied to rest only
- confidence: sure

## A rectangle whose size or radius keys pass through a zero corner radius jumps instead of morphing, without a warning
- where: packages/lottie/src/read/geometry.ts:66 (rectTriples), :137 (builtOutline)
- scenario: `r = min(w, h, radius)`, and at `r === 0` the outline has 4 vertices; otherwise it has 8. A rounded rect (`r: 10`) whose `s` is keyed from `[0,0]` to `[100,100]`, a common grow-in, gives a 4-vertex first key and an 8-vertex second. The outline keys go through `lerpPathData`, which can't morph between different vertex counts, so the rect pops at the halfway point instead of growing. `pathOutline` warns about mismatched counts; `builtOutline` doesn't. lottie-web rebuilds the rect every frame, so it never hits this.
- evidence: read
- severity: medium
- fix: packages/lottie/src/read/geometry.ts
- size: function
- cause: vertex count depends on keyed values
- confidence: likely

## The writer drops a group's clip path without a warning
- where: packages/lottie/src/write.ts:41 (leavesOf)
- scenario: an `SvgGroupNode` with `clip` (from a parsed `<clipPath>`) is flattened into its leaves and the clip is ignored. The Lottie file draws the content unclipped. `writeLottie`'s doc promises a warning for each thing it cannot write, and here none is given (`hidden`, opacity and non-path kinds are all handled or warned).
- evidence: read
- severity: medium
- size: line
- cause: unhandled SvgGroupNode field
- confidence: sure

## The trim offset pushes keyed edges past the path's end without a warning
- where: packages/lottie/src/read/shapes.ts:86 (trimFor)
- scenario: the trim offset `o` is added to both edges (`v / 100 + shift`). The "wraps past the end of its path" warning only fires when neither edge is keyed. Take `o: 90` (shift 0.25) with `e` keyed 0→100: the end track reaches 1.25, and the binder cuts it off at the path's end with nothing said. The static case warns about exactly this.
- evidence: read
- severity: low
- size: line
- cause: wrap check skipped for keyed edges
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
