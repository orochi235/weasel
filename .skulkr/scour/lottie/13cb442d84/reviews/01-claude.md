## A layer's start time (`st`) shifts only a precomposition's children, not the layer's own keys or its time remap
- where: packages/lottie/src/read/layers.ts:70 (remapped), packages/lottie/src/read/layers.ts:155 (compOf)
- scenario: a shape layer with `st: 10` (a layer slid 10 frames later in After Effects, common in exports) and a position key at frame 0 → lottie-web evaluates every keyframed property of a layer at `comp.renderedFrame - elem.data.st` (`KeyframedValueProperty.offsetTime = elem.data.st`), so the move starts at comp frame 10; the import keys the transform, opacity, shape and paint tracks at frame 0 on the comp clock, so it plays 10 frames early. The same holds for a precomposition layer's own transform/opacity keys, and for `tm`: `remapped` places the remap at `first.t` on the outer clock and never applies `st`, so a time-remapped precomp with `st ≠ 0` is misplaced by `st` frames. The module header states the opposite rule ("a layer's own keys are on its composition's clock").
- evidence: read (lottie-web behavior from memory of its source, not run here)
- severity: medium
- fix: packages/lottie/src/read/layers.ts
- size: function
- cause: `st` applied only to nested comp tracks, not to the layer's own tracks
- confidence: likely

## A trim's edges are swapped at rest but not in their tracks
- where: packages/lottie/src/read/shapes.ts:96 (trimFor)
- scenario: a trim whose start is keyed above its end (e.g. `s` 100→0 while `e` holds at 0, or edges that cross mid-animation) → the leaf's rest trim is `{start: min, end: max}`, but the `.trim.start`/`.trim.end` tracks carry `s` and `e` unswapped, so once the clip plays the binder gets start > end and draws nothing (or the opposite span), while lottie-web draws from the lesser edge to the greater at every frame. A moving edge pushed past 1 by the offset `shift` likewise wraps without the warning the still case gives.
- evidence: read
- severity: low
- size: function
- cause: min/max applied to rest values only
- confidence: sure

## Union-of-key-times eases are taken by index, misaligned when a prop has two keys at one time
- where: packages/lottie/src/read/geometry.ts:139 (builtOutline), packages/lottie/src/read/shapes.ts:72 (joined)
- scenario: a rectangle whose size has keys at frames 0, 10, 10, 20 (a jump at 10) → `times` is deduplicated to [0, 10, 20] but `ease` reads `moving[0].keys![n]` by position, so the key at 20 takes the easing of the second key at 10 and the jump is lost (the duplicate collapses into one key). Same indexing in `joined`.
- evidence: read
- severity: low
- size: line
- cause: index into keys after Set dedupe of times
- confidence: sure

## A precomposition layer's content is not clipped to the layer's `w`×`h`, and nothing warns
- where: packages/lottie/src/read/layers.ts:111 (contentOf)
- scenario: a precomp layer (`ty: 0`, `w: 100, h: 100`) whose inner layers extend past 100×100 → lottie-web clips the precomp to its rect; the import draws everything, with no `onWarn` though the function's contract is to warn for each thing it cannot carry.
- evidence: read
- severity: low
- size: function
- cause: precomp bounds ignored
- confidence: likely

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

<!-- done: 4 findings, files read: 15 -->
