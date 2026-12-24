## Program readiness ignores custom shaders still compiling
- where: packages/renderer/src/WeaselRenderer.ts:358 (programsReady)
- scenario: After the built-in programs finish, register a WGSL shader on the renderer, then poll programsReady before drawing with it. This reports true while the new shader is compiling because ContextResources checks only its own programs. The same happens for an in-flight replacement held by CustomPrograms.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/CustomPrograms.ts
- size: function
- cause: readiness omits the custom program registry and pending replacements
- confidence: sure

## Changing a pixel tolerance in place leaves retained paths at the old tolerance
- where: packages/renderer/src/WeaselRenderer.ts:220 (render)
- scenario: Render an unchanged retained group containing curves with a tolerance object such as { px: 4 }. Change its px field to 0.25 and pass it to setFlattenTolerance again, as when updating a quality control. A normal path draw reads the new numeric tolerance, but the retained surface can still reuse its old faceted curves because sameStamp compares the same object reference.
- evidence: read
- severity: medium
- fix: none beyond the file in where
- size: line
- cause: mutable tolerance object used as a cache stamp
- confidence: sure

## registerProgram documents synchronous compile errors that WebGPU reports later
- where: packages/renderer/src/WeaselRenderer.ts:140 (registerProgram)
- scenario: Pass the handle for a WGSL program with a shader-body type error to registerProgram inside try/catch, following its public method comment. The WebGPU branch installs the program before compilation info resolves. The catch around registration does not receive the compile failure, which the backend can only report later.
- evidence: read
- severity: low
- fix: none beyond the file in where
- size: line
- cause: WebGL compile timing documented for a backend-independent method
- confidence: sure

## Shader commands promise group color processing for WGSL modules that bypass it
- where: packages/renderer/src/DrawCommand.ts:312 (ShaderDrawCommand)
- scenario: Register a complete WGSL module with its own vertex and fragment entry points and a fragment returning opaque red. Draw its command in a plain group with alpha 0.5. The module is passed through unchanged, so its fragment output stays opaque unless the module implements the kit color operation itself. The command documentation promises that enclosing alpha and color matrix apply to whatever the shader writes.
- evidence: read
- severity: low
- fix: none beyond the file in where
- size: line
- cause: custom shader documentation omits the full-module WGSL contract
- confidence: sure

## Files read

packages/renderer/src/DrawCommand.ts
packages/renderer/src/WeaselRenderer.ts
packages/renderer/src/batchBuffers.ts

<!-- done: 4 findings, files read: 3 -->
