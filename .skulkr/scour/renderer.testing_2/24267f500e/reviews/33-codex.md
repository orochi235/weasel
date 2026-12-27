## The draw watcher misses a program already in use when installed
- where: packages/renderer/src/testing/watchDraws.ts:22 (watchDraws)
- scenario: Bind a program, install a watcher for it, then draw with the still-current program. The draw falls inside the watch period, but the watcher starts with a null program and misses it until useProgram is called again.
- evidence: read
- severity: low
- fix:
- size: line
- cause: uninitialized current-program tracking
- confidence: sure

## Installing a second draw watcher on a context throws
- where: packages/renderer/src/testing/watchDraws.ts:26 (watchDraws)
- scenario: Watch one set of programs, then start a separate watch for the next phase on the same WebGL2 context. The first watch installed nonconfigurable, nonwritable own draw methods, so the second throws when it tries to replace the first draw wrapper, after already wrapping useProgram.
- evidence: read
- severity: low
- fix:
- size: line
- cause: permanent draw method descriptors
- confidence: sure

## Descriptor snapshots promise the caller's iterable type after replacing it with an array
- where: packages/renderer/src/testing/recordedArg.ts:34 (recordedDescriptor)
- scenario: Pass a texture descriptor whose size is a Set containing 64, 32 and 1, a supported iterable extent. Type inference says the returned descriptor's size is still a Set, so calling size.has(64) typechecks. The snapshot uses Array.from and the call throws.
- evidence: read
- severity: low
- fix:
- size: design
- cause: generic return type preserves input subtypes lost in the snapshot
- confidence: sure

## A member name before an input declaration makes the recorder treat the input as active
- where: packages/renderer/src/testing/vertexInputs.ts:100 (vertexInputs)
- scenario: A GLSL ES 3 vertex shader declares a struct with a member called uv, then declares in vec2 uv, and uses a separate position input in main. The unused uv input gets a location because the parser counts the earlier struct member as a use. This can make an enabled pointer for uv consume an upload that the shader would leave for the next draw.
- evidence: read
- severity: low
- fix:
- size: function
- cause: whole-shader token counts ignore declaration positions
- confidence: sure

## A draw containing only restart indices is recorded as reading vertices
- where: packages/renderer/src/testing/recordedVertices.ts:130 (draw)
- scenario: Use the Uint16 primitive-restart index 0xFFFF as in the recorder's indexed-draw tests, but submit a range that consists entirely of restart indices. The index decoder yields an empty vertex list and no upload is consumed, yet recordedDraw returns a record with the current program. A test checking whether the program drew any vertices gets a false positive.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/drawnReads.ts
- size: function
- cause: draw metadata is recorded even when the decoded vertex window is empty
- confidence: sure

## Files read

packages/renderer/src/testing/rampPosition.ts
packages/renderer/src/testing/recordedArg.ts
packages/renderer/src/testing/recordedLayout.ts
packages/renderer/src/testing/recordedProgramState.ts
packages/renderer/src/testing/recordedVertices.ts
packages/renderer/src/testing/recorderCtx.ts
packages/renderer/src/testing/sameGpu.ts
packages/renderer/src/testing/standInKeys.ts
packages/renderer/src/testing/stencilledEvenOdd.ts
packages/renderer/src/testing/stencilledOutline.ts
packages/renderer/src/testing/trimClip.ts
packages/renderer/src/testing/trimCutBands.ts
packages/renderer/src/testing/trimRibbonPolygons.ts
packages/renderer/src/testing/uploadStrides.ts
packages/renderer/src/testing/vertexInputs.ts
packages/renderer/src/testing/vertexUploads.ts
packages/renderer/src/testing/watchDraws.ts
packages/renderer/src/testing/wgsl.ts

<!-- done: 5 findings, files read: 18 -->
