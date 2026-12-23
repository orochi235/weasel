## Null JSON crashes before the importer can report an invalid animation
- where: packages/lottie/src/read.ts:109 (readLottie)
- scenario: A consumer passes the text `"null"` from an empty animation slot in a JSON response. Parsing succeeds, then reading `raw.fr` throws a property-access TypeError instead of identifying the input as an invalid animation.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unchecked root after JSON parse
- confidence: sure

## Independently eased dimensions of a built shape silently share the X easing
- where: packages/lottie/src/read/geometry.ts:162 (builtOutline)
- scenario: An ellipse's size animates from [20, 20] to [80, 80] with width easing in and height easing out. The outline track uses only the first easing, so width and height stay equal instead of producing an ellipse during the span. A lone animated size property triggers no approximation warning.
- evidence: read
- severity: medium
- fix: packages/lottie/src/read/keys.ts
- size: design
- cause: outline keys collapse dimension-specific easing
- confidence: sure

## A held shape parameter drifts when another parameter has keys on a different schedule
- where: packages/lottie/src/read/geometry.ts:162 (builtOutline)
- scenario: A rectangle holds its initial size from frame 0 until a jump at frame 30, while position also has a key at frame 15. The merged outline rows use linear easing, so the rectangle grows from frame 15 to 30 instead of maintaining its size until frame 30.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: merged rows omit the left-hand value at a hold boundary
- confidence: sure

## A path that starts empty never appears
- where: packages/lottie/src/read/geometry.ts:181 (pathOutline)
- scenario: A shape key at frame 0 contains an empty vertex list and its next key contains a populated closed path. The first key lowers to an empty string, causing the entire shape to be discarded instead of allowing the populated path to appear.
- evidence: read
- severity: low
- fix: packages/lottie/src/read/shapes.ts
- size: function
- cause: empty rest outline used as a missing-property sentinel
- confidence: sure

## Negative precomposition stretch silently plays forward
- where: packages/lottie/src/read/layers.ts:54 (started)
- scenario: An author sets a precomposition's time stretch to -100% to reverse a child animation. The import treats sr = -1 as rate 1 and plays the child's keys forward without warning.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: nonpositive stretch falls back to forward unit speed
- confidence: sure

## A nested layer's open-start window cannot survive clip JSON round-trip
- where: packages/lottie/src/read/layers.ts:43 (windowed)
- scenario: An asset has a child layer with no in point, so its imported window starts at -Infinity. Saving and loading the clip via JSON changes that start to null, and bindClip rejects the window because only its end may be null. The read clip should carry a serializable window that remains open at the start of the child composition.
- evidence: read
- severity: low
- fix:
- size: function
- cause: nonfinite window start in serializable clip
- confidence: sure

## A time remap with three keys turns held source frames into ramps
- where: packages/lottie/src/read/layers.ts:76 (remapped)
- scenario: A precomposition time-remap holds source second 0 until parent frame 20, jumps to source second 1 and holds it until parent frame 40, then jumps back to 0. The three-key branch interpolates between those source times and plays intermediate child frames instead of freezing and jumping.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: piecewise linear remap drops hold discontinuities
- confidence: sure

## A closed path and an open path can evade the incompatible-outline warning
- where: packages/lottie/src/read/geometry.ts:173 (warnUnmorphable)
- scenario: A closed triangular key and an open four-vertex key both produce three cubic commands. The reader sees matching counts and stays silent, but SVG path interpolation sees the closing Z on only one side and switches paths halfway through the span.
- evidence: read
- severity: low
- fix:
- size: function
- cause: compatibility check counts cubic commands only
- confidence: sure

## A mask array without the optional mask flag is silently ignored
- where: packages/lottie/src/read/layers.ts:145 (compOf)
- scenario: A shape layer JSON has a nonempty masksProperties array and omits hasMask. The layer is drawn unmasked, and the vocabulary suppresses the mask warning unless hasMask is true, so onWarn never tells the caller the visible result changed.
- evidence: read
- severity: medium
- fix: packages/lottie/src/read/vocabulary.ts
- size: line
- cause: mask warning depends on an optional redundant flag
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

<!-- done: 9 findings, files read: 9 -->
