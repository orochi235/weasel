## A parsed null animation throws before import can report it
- where: packages/lottie/src/read.ts:109 (readLottie)
- scenario: Pass the result of loading a JSON file whose contents are null, or pass the text "null" directly → accessing raw.fr throws a property-access TypeError. The unknown-input import boundary should reject a non-animation root explicitly.
- evidence: read
- severity: low
- size: line
- cause: unchecked root cast
- confidence: sure

## An empty first path key discards every subsequent outline
- where: packages/lottie/src/read/geometry.ts:181 (pathOutline)
- scenario: Import a shape whose first key is an empty open path and whose next key has visible vertices → pathData returns an empty string for the first key, and the falsy rest check discards the shape and all its keys. The later outline should be visible at its own key even when morphing requires a jump.
- evidence: read
- severity: medium
- fix: packages/lottie/src/read/shapes.ts
- size: design
- cause: empty outline mistaken for absent geometry
- confidence: sure

## Merging procedural shape keys samples every vector axis with the first axis easing
- where: packages/lottie/src/read/keys.ts:168 (valueAt)
- scenario: Animate a rectangle's position from [0,0] to [100,100] with different x and y easing, and give its size a key halfway through that span → the generated midpoint outline uses the x timing for its y coordinate. Even with the documented straight interpolation between generated outlines, the outline at the generated key should use the actual per-axis positions.
- evidence: read
- severity: medium
- size: function
- cause: vector sampling drops dimension-specific easing
- confidence: sure

## Precompositions ignore negative time stretch
- where: packages/lottie/src/read/layers.ts:54 (started)
- scenario: Import a precomposition reversed with a negative stretch and with its start time at the end of the outer span → the fallback rate of 1 holds the first inner state through that span, while the source samples the inner clock backward.
- evidence: read
- severity: medium
- size: function
- cause: negative stretch falls through to unit rate
- confidence: sure

## Stretch makes child layers appear before the precomposition's start time
- where: packages/lottie/src/read/layers.ts:56 (started)
- scenario: A precomposition is visible from frame 0, has st: 20 and sr: 2, and contains a solid visible from inner frame 0 → at outer frame 10 the nested rate clamps the inner clock to 0, so the solid appears even though the inner clock should be at frame -5 and the solid should be hidden. With sr: 1 the unretimed nested clock can pass the negative time through.
- evidence: read
- severity: medium
- size: design
- cause: rate wrapper clamps signed composition time
- confidence: sure

## An animated rectangle loses its fixed corner radius while growing
- where: packages/lottie/src/read/geometry.ts:167 (builtOutline)
- scenario: Grow a square linearly from 10 to 90 units with a static corner radius of 20 → halfway, the source's 50-unit square has radius 20, but the imported outline interpolates the endpoint radii 5 and 20 to 12.5. This path also skips the approximation warning because only size is keyed.
- evidence: read
- severity: medium
- size: function
- cause: radius cap applied only at outline keys
- confidence: sure

## A size key turns a position hold into visible movement before the jump
- where: packages/lottie/src/read/geometry.ts:164 (builtOutline)
- scenario: Hold an ellipse at x = 0 from frame 0 to 30 and jump to x = 100 at frame 30, with an independent size key at frame 15 → row 15 has x = 0 and row 30 has x = 100, and the generated linear span moves the ellipse between them. The import should preserve the step while allowing size to interpolate.
- evidence: read
- severity: medium
- size: function
- cause: merged timeline drops discontinuities
- confidence: sure

## The declared transform type rejects a separated x position property
- where: packages/lottie/src/read/json.ts:35 (RawTransform)
- scenario: Give a transform the separated position consumed by positionParts, p: { s: true, x: { k: 20 }, y: { k: 30 } } → the declared x type intersects RawProp's string expression field with RawProp | string, so the ordinary x property fails typechecking and positionParts has to assert the type it expects.
- evidence: read
- severity: low
- fix: packages/lottie/src/read/transform.ts
- size: design
- cause: intersection narrows expression and axis fields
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

<!-- done: 8 findings, files read: 9 -->
