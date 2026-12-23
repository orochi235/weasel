## Split position's X property is impossible to construct with the declared raw types
- where: packages/lottie/src/read/json.ts:34 (RawTransform.p)
- scenario: A TypeScript producer describes a split position with p: { s: true, x: { a: 0, k: 50 }, y: { a: 0, k: 20 } }. The reader explicitly handles that representation, but RawProp's x: string intersects the added x union and rejects the object.
- evidence: read
- severity: low
- fix: packages/lottie/src/read/transform.ts
- size: design
- cause: intersection retains expression-only X type
- confidence: sure

## Built shapes silently lose independent per-axis easing
- where: packages/lottie/src/read/geometry.ts:164 (builtOutline)
- scenario: Animate an ellipse's width and height in the same size property, with linear X easing and an ease-in on Y. With size as the only animated property, together is true, and the entire outline takes X's linear timing. Its height changes too early and this path emits no easing warning.
- evidence: read
- severity: medium
- fix: packages/lottie/src/read/keys.ts
- size: function
- cause: vector easing reduced to first axis
- confidence: sure

## Combining staggered shape parameters turns hold keys into motion
- where: packages/lottie/src/read/geometry.ts:162 (builtOutline)
- scenario: Move a rectangle with its position held at the original location until frame 30, while its size animates through an additional key at frame 15. The frame-15 outline samples the held position, but the frame-30 outline contains its new position. The import interpolates that translation smoothly from frames 15 to 30 instead of keeping the position fixed until frame 30.
- evidence: read
- severity: medium
- size: function
- cause: union rows discard hold discontinuities
- confidence: sure

## A path that starts empty never appears when its later key draws it
- where: packages/lottie/src/read/geometry.ts:181 (pathOutline)
- scenario: Import a filled path with an empty closed bezier at its first hold key and a triangle at the next key. The first value becomes an empty path string and pathOutline returns null even though there is later drawable geometry. The whole path is skipped instead of appearing at the second key.
- evidence: read
- severity: medium
- fix: packages/lottie/src/read/shapes.ts
- size: function
- cause: initial outline used to decide lifetime drawability
- confidence: sure

## Sampling an intermediate vector uses the first axis's easing for every axis
- where: packages/lottie/src/read/keys.ts:168 (valueAt)
- scenario: A built rectangle has a size span with linear width and ease-in height, and its position has an extra key halfway through that span. The imported outline at the extra key already has too much height. Although readProp stores each axis's easing, valueAt samples the entire vector with the first axis's easing.
- evidence: read
- severity: medium
- size: function
- cause: intermediate vector sample discards per-axis timing
- confidence: sure

## A negatively stretched precomposition plays forward
- where: packages/lottie/src/read/layers.ts:54 (started)
- scenario: Reverse a nested animation using a negative layer Stretch in the authoring tool and import the resulting precomposition with sr: -1. The importer falls back to rate 1, so its child keys run forward instead of backward, with no warning.
- evidence: read
- severity: medium
- size: function
- cause: negative stretch treated as default
- confidence: likely

## A missing layer window endpoint creates a clip that cannot round-trip through JSON
- where: packages/lottie/src/read/layers.ts:43 (windowed)
- scenario: Read a precomposition whose child layer omits its optional in and out points. The reader emits a window of [-Infinity, Infinity]. JSON serialization turns both into null, and the clip's opening window endpoint must be numeric when the saved clip is bound.
- evidence: read
- severity: low
- size: function
- cause: unbounded runtime sentinels emitted as clip data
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
<!-- done: 7 findings, files read: 9 -->
