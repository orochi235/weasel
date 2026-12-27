## Index data uploaded through a copy binding is forgotten before the first indexed draw
- where: packages/renderer/src/testing/recordedVertices.ts:141 (writeBuffer)
- scenario: Bind a fresh buffer to COPY_WRITE_BUFFER, upload Uint16Array.of(0, 1, 2), then bind it to ELEMENT_ARRAY_BUFFER. With two pending vertex uploads in disjoint spans, one at vertices 0–2 and the other at vertices 3–5, drawElements with those three indices consumes both uploads. The write was skipped because the buffer had no index snapshot yet. Only the first span should be consumed, leaving the second available for a later draw.
- evidence: read
- severity: medium
- size: function
- cause: index classification depends on the write target and on an existing snapshot
- confidence: sure

## A queued vertex upload keeps an obsolete stride after its only pointer is replaced
- where: packages/renderer/src/testing/recordedVertices.ts:108 (setPointer)
- scenario: Set and enable a two-float pointer to buffer A, upload A, then update that pointer to buffer B. With no pointers left to A, use another VAO to configure A with a three-float pointer, and inspect createUploadTracker before drawing. Restriding the old layout with no readers is a no-op, so A's pending upload stays associated with the old layout and reports two floats despite the only remaining layout reading it at three.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/pendingUploads.ts
- size: function
- cause: removing the last reader cannot release the pending upload's layout association
- confidence: sure

## Deleting a current program drops its linked input set before the program stops drawing
- where: packages/renderer/src/testing/recordedProgramState.ts:80 (recordAttributes.remove)
- scenario: Use a program with a linked input at location 0 and a VAO with enabled pointers and pending uploads at locations 0 and 1. Delete the current program and draw again before changing programs. The current program remains valid for that draw, but its input set has been removed, so the recorder attributes both uploads to the draw and consumes the upload at location 1.
- evidence: read
- severity: low
- fix: packages/renderer/src/testing/glRecorder.ts, packages/renderer/src/testing/recordedVertices.ts
- size: design
- cause: eager deletion of state belonging to a still-current program
- confidence: sure

## Descriptor dictionaries from an iframe retain live mutable data in the recorder
- where: packages/renderer/src/testing/recordedArg.ts:47 (copied)
- scenario: Pass a GPUTextureDescriptor with a size object created by a same-origin iframe to the fake device's createTexture, then change size.width for the next texture. The first recorded descriptor's size changes too because the iframe object's prototype differs from this realm's Object.prototype. The first descriptor should retain the original width.
- evidence: read
- severity: low
- size: function
- cause: same-realm plain-object check on nested descriptor dictionaries
- confidence: sure

## GLSL ES 1.00 attributes disappear from linked recorder programs
- where: packages/renderer/src/testing/vertexInputs.ts:61 (vertexInputs)
- scenario: Compile a WebGL2 vertex shader with implicit GLSL ES 1.00 source `attribute vec2 position; void main() { gl_Position = vec4(position, 0.0, 1.0); }` and a matching fragment shader. After binding position to location 0 and linking, getAttribLocation returns -1 and the draw recorder excludes its upload. The shader declares and uses a valid input at the bound location.
- evidence: read
- severity: low
- size: line
- cause: the declaration reader recognizes only GLSL ES 3.00's in keyword
- confidence: sure

## An unused shader declaration consumes an upload a real draw does not read
- where: packages/renderer/src/testing/recordedProgramState.ts:30 (linkInputs)
- scenario: Link a GLSL ES 3.00 shader with position at location 0 and an unused UV input at location 1. Reuse a VAO with enabled arrays and pending uploads at both locations. The recorder exposes UV as an active attribute and consumes both uploads on the draw, while WebGL reports -1 for UV and reads only the position input.
- evidence: read
- severity: low
- size: design
- cause: the linked input set contains every declaration regardless of activity
- confidence: sure

## Curved cut bands excuse differences where a dashed stroke has no cap
- where: packages/renderer/src/testing/trimCutBands.ts:80 (trimCutBands)
- scenario: Build a uniform-width open curved ribbon with dashes and place its end trim strictly inside a dash gap on a flattened curved segment. The helper cuts the continuous flattening and adds an outline band around a cap in that gap. The clipped and rebuilt meshes stop at the preceding dash, so a stray pixel near that fictitious cap can pass offCuts despite being away from every painted edge.
- evidence: read
- severity: low
- size: function
- cause: cut-band construction uses the undashed polyline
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
packages/renderer/src/testing/vertexInputs.ts
packages/renderer/src/testing/vertexUploads.ts
packages/renderer/src/testing/wgsl.ts

<!-- done: 7 findings, files read: 16 -->
