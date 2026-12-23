## An omitted layer in point prevents the clip from surviving a JSON round trip
- where: packages/lottie/src/read/layers.ts:41 (windowed)
- scenario: Import a precomposition containing a solid with omitted ip and op, then persist the resulting clip as JSON. The nested window begins at -Infinity, which becomes null. bindClip rejects null at the start of the window when the clip is loaded again.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unbounded layer defaults emitted as serialized window endpoints
- confidence: sure

## Negative precomposition stretch plays forward at normal speed
- where: packages/lottie/src/read/layers.ts:52 (started)
- scenario: Import a reversed precomposition with sr: -1 whose child moves from left to right. The rate falls back to 1, so the child plays forward without a warning.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: negative stretch filtered out
- confidence: sure

## Adding a third time-remap key turns holds into ramps
- where: packages/lottie/src/read/layers.ts:75 (remapped)
- scenario: A precomp has time-remap keys at frames 0, 30 and 60 with source values 0, 1 and 2 seconds and h: 1 on the first key. It advances continuously toward 1 second over the first 30 frames, where Lottie freezes at 0 and then jumps. The multi-key fallback warns that it uses straight runs, even though the two-key path can express the hold.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: multi-key remap discards discontinuities
- confidence: sure

## Split position objects cannot be represented by the declared raw transform type
- where: packages/lottie/src/read/json.ts:35 (RawTransform)
- scenario: The position reader supports { s: true, x: { a: 0, k: 10 }, y: { a: 0, k: 20 } } in a layer's transform. Code building the same layer as a RawLayer cannot supply x because RawProp already requires x to be a string when present. The intersection only narrows that field and the position reader must cast to retrieve the axis.
- evidence: read
- severity: low
- fix: packages/lottie/src/read/transform.ts
- size: design
- cause: intersecting incompatible expression and axis fields
- confidence: sure

## A held rectangle position slides when size has its own keys
- where: packages/lottie/src/read/geometry.ts:160 (builtOutline)
- scenario: A rectangle holds its position from frame 0 until it jumps right at frame 30, and has a size key at frame 15. The generated outlines put the rectangle on the left at frame 15 and on the right at frame 30, then interpolate across those outlines. The rectangle begins moving 15 frames early.
- evidence: read
- severity: medium
- fix: packages/lottie/src/read/keys.ts
- size: function
- cause: merged outline timeline omits the pre-jump value
- confidence: sure

## Built outlines silently apply the X easing to both axes
- where: packages/lottie/src/read/geometry.ts:162 (builtOutline)
- scenario: Animate the size of an ellipse from narrow and short to wide and tall, using fast-out easing on width and slow-in easing on height. With size as the only animated property, the outline track uses width's easing for height too and issues no warning. If a position key adds a row inside that span, valueAt also samples height with width's easing and bakes the wrong height into that row.
- evidence: read
- severity: medium
- fix: packages/lottie/src/read/keys.ts
- size: design
- cause: first component ease used for all dimensions during outline construction
- confidence: sure

## A masked precomposition loses its viewport clip when masks are skipped
- where: packages/lottie/src/read/layers.ts:109 (boxed)
- scenario: Import an 80 by 80 precomposition containing a larger solid, with a mask on the precomp layer. The importer warns that it draws without the unsupported mask, but also drops the 80 by 80 clip. The solid can spill beyond the precomp viewport even where dropping the mask alone should leave the ordinary precomp bounds in effect.
- evidence: read
- severity: low
- fix:
- size: line
- cause: clip omitted for a mask the importer never applies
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

<!-- done: 7 findings, files read: 9 -->
