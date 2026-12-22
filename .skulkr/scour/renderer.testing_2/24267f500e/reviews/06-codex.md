## Uploads after a recorder reset lose the still-bound vertex buffer
- where: packages/renderer/src/testing/vertexUploads.ts:54 (createUploadTracker)
- scenario: Bind a vertex buffer, configure its attribute, upload, and read uploads. Reset the recorder and issue another bufferSubData to the same still-bound ARRAY_BUFFER. The tracker throws for a missing stride on null even though it already learned the buffer's stride and reset only clears recorded calls.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: binding state discarded at each scan
- confidence: sure

## The upload tracker retains deleted buffer handles for its lifetime
- where: packages/renderer/src/testing/vertexUploads.ts:47 (createUploadTracker)
- scenario: Track successive renders while replacing geometry and evicting old mesh buffers. Each new buffer recorded with its attribute pointer adds a strong reference, and recorded deleteBuffer calls never remove it. Keeping the tracker across frames retains all the evicted handles.
- evidence: read
- severity: low
- fix:
- size: function
- cause: strong stride map without buffer retirement
- confidence: sure

## Upload readers return the wrong window for ordinary WebGL2 overloads
- where: packages/renderer/src/testing/vertexUploads.ts:35 (payload)
- scenario: Upload a packed vertex slice with bufferData(target, source, usage, 2, 4). The tracker reports the entire source. With bufferSubData(target, 0, source, 2, 0), WebGL uploads the remaining elements and the tracker reports an empty slice. The batch reader makes the same zero-length mistake for subuploads.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/recorderCtx.ts
- size: function
- cause: incomplete source-window overload semantics
- confidence: sure

## Stencil padding changes the bounds of a path that starts with a curve
- where: packages/renderer/src/testing/stencilledEvenOdd.ts:19 (stencilledEvenOdd)
- scenario: The curved-ring fixture in evenOddBatch.browser.test.ts starts at x=48 with a first cubic control at x=70. The added contour runs to that control point, outside the first cubic's attained x range. A cubic-first outline such as M 0 0 C 100 0 0 20 10 20 L 0 20 Z then acquires a right bound of 100. A bounds-relative gradient on the stencil reference samples different positions even though the added contour has zero fill area.
- evidence: read
- severity: low
- fix:
- size: function
- cause: raw coordinate pair treated as an on-path edge endpoint
- confidence: sure

## A repeated initial anchor defeats the stencil-forcing fixture
- where: packages/renderer/src/testing/stencilledEvenOdd.ts:19 (stencilledEvenOdd)
- scenario: Pass a square parsed from M 0 0 L 0 0 L 10 0 L 10 10 L 0 10 Z as a stencil reference. Both padding points are identical. The even-odd work estimator excludes zero-length edges, so the square remains eligible for triangulation and the reference can exercise the same batch path it was meant to check against the stencil.
- evidence: read
- severity: low
- fix:
- size: function
- cause: padding assumes the first edge has nonzero length
- confidence: sure

## Trim comparisons retain ten live WebGL contexts within a single test
- where: packages/renderer/src/testing/trimClip.ts:46 (paint)
- scenario: A cap, paint, metric or stencil case renders two fresh canvases for each of five trims. On a browser with an eight-context budget, the ninth render can force context loss before the afterEach callback releases any of the previous contexts. Each canvas is used only for its immediate pixel readback, so the fixture requires a larger context budget than the comparison needs.
- evidence: read
- severity: low
- fix:
- size: function
- cause: context release deferred until the entire test ends
- confidence: likely

## Files read

packages/renderer/src/testing/rampPosition.ts
packages/renderer/src/testing/recorderCtx.ts
packages/renderer/src/testing/standInKeys.ts
packages/renderer/src/testing/stencilledEvenOdd.ts
packages/renderer/src/testing/trimClip.ts
packages/renderer/src/testing/vertexUploads.ts
packages/renderer/src/testing/wgsl.ts

<!-- done: 6 findings, files read: 7 -->
