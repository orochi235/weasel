## The benchmark reports the upper middle sample as the median
- where: packages/renderer/src/markerStrokes.bench.ts:71 (sample reporting)
- scenario: Run with the default 40 samples. The printed time is the 21st fastest sample, while the median is the mean of the 20th and 21st. With the supported `--samples 2` the printed result is always the slower sample.
- evidence: read
- severity: low
- fix:
- size: line
- cause: upper-middle indexing for even sample counts
- confidence: sure

## A missing output filename can silently discard or misdirect benchmark results
- where: packages/renderer/src/markerStrokes.bench.ts:18 (arg)
- scenario: Run the documented benchmark with `--out` and omit its filename. The run finishes without saving samples when the option is last, or appends samples to a file literally named `--label` when followed by `--label trial`. The requested output option should fail before timing starts when its filename is missing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: value-taking flags accept a missing value or another flag
- confidence: sure

## A one-texel mesh bake samples a bounding-box corner
- where: packages/renderer/src/meshPaint/bake.ts:113 (bakeMesh)
- scenario: Call the exported `bakeMesh` with size 1 and a rectangular patch whose left corners are red and right corners are blue. The sole texel is red because its center at (0.5, 0.5) maps to the minimum x and y of the patch. The single sample should represent the middle of the box, where this patch is purple. A solid curved patch that covers its box center but misses the minimum-x/minimum-y corner can instead bake fully transparent.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the forced one-texel span centers the sampling lattice between texels at size 1
- confidence: sure

## Files read

packages/renderer/src/index.ts
packages/renderer/src/internal.ts
packages/renderer/src/markerCommands.ts
packages/renderer/src/markerStrokes.bench.ts
packages/renderer/src/math/patternSpace.ts
packages/renderer/src/mesh.ts
packages/renderer/src/meshPaint/bake.ts

<!-- done: 3 findings, files read: 7 -->
