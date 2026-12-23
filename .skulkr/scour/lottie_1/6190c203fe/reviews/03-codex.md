## A JSON null throws before the importer can report a bad document
- where: packages/lottie/src/read.ts:108 (readLottie)
- scenario: Pass the text "null", as can happen with a missing animation returned by a JSON endpoint. JSON.parse succeeds and reading raw.fr throws a property-access TypeError instead of rejecting the value as an invalid animation.
- evidence: read
- severity: low
- size: line
- cause: unchecked root cast
- confidence: sure

## Independent outline properties turn hold keys into ramps
- where: packages/lottie/src/read/geometry.ts:162 (builtOutline)
- scenario: Animate a rectangle's center with a hold from frame 0 to 20 and add a size key at frame 10. The merged outline drops all incoming easing and begins interpolating the center during frames 10–20. The center should stay fixed until frame 20 while the size can change continuously.
- evidence: read
- severity: medium
- size: function
- cause: merged rows drop discontinuities
- confidence: sure

## An initially empty animated path is discarded even when later keys draw it
- where: packages/lottie/src/read/geometry.ts:179 (pathOutline)
- scenario: A shape path begins with an empty vertex list and later switches on a hold to a nonempty contour. The first key normalizes to an empty string, so the whole path is dropped and never appears.
- evidence: read
- severity: low
- size: function
- cause: empty initial outline treated as missing animation
- confidence: sure

## Split position's x axis is unrepresentable in the declared raw transform
- where: packages/lottie/src/read/json.ts:35 (RawTransform)
- scenario: Type a normal separated position as RawTransform with p.s true and p.x and p.y both scalar properties. The x object must satisfy both RawProp's string x and the intersection's RawProp-or-string x, so constructing the value fails typechecking even though the reader consumes that form.
- evidence: read
- severity: low
- fix: packages/lottie/src/read/transform.ts
- size: design
- cause: expression and separated axis share an intersected field
- confidence: sure

## Rectangle and ellipse outlines silently use the first component's easing for both components
- where: packages/lottie/src/read/geometry.ts:162 (builtOutline)
- scenario: Key an ellipse's size from [20,20] to [100,100] with separate X and Y easing so its width grows before its height. Even with size as the sole moving property, the resulting outline applies ease[0] to the entire morph. The width and height grow together and the importer gives no warning.
- evidence: read
- severity: medium
- size: function
- cause: vector easing collapsed before outline interpolation
- confidence: sure

## Sampling a vector property between keys discards component-specific easing
- where: packages/lottie/src/read/keys.ts:165 (valueAt)
- scenario: Animate a rectangle's size with X easing in and Y easing out, then key its corner radius halfway through that size span. The inserted outline row samples both size components with the X easing, so the rectangle's height is wrong even at the inserted key, where an exact height is available from the source.
- evidence: read
- severity: medium
- size: function
- cause: sampler uses only the first easing
- confidence: sure

## A negative precomposition stretch silently plays at normal speed
- where: packages/lottie/src/read/layers.ts:54 (started)
- scenario: Import a precomposition exported with reverse time stretch and no time remap. Its stretch is negative, so the importer plays the child clock forward at rate 1 and never reports the lost reversal.
- evidence: read
- severity: medium
- size: function
- cause: nonpositive stretch falls back to forward playback
- confidence: sure

## A layer with no in point can produce a clip that fails to bind after JSON storage
- where: packages/lottie/src/read/layers.ts:43 (windowed)
- scenario: Read a drawing layer with an explicit early out point and no in point, then serialize and restore the returned clip. Its visibility window starts at -Infinity, which JSON serializes as null and bindClip rejects for the opening endpoint.
- evidence: read
- severity: medium
- size: function
- cause: unbounded opening has no Clip JSON representation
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
