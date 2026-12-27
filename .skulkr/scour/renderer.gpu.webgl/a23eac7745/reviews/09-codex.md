## A comment before the GLSL version directive breaks color-only draws into pick targets
- where: packages/renderer/src/gpu/webgl/fragmentOutputs.ts:19 (fragmentOutputNames)
- scenario: Create a GLSL ES 3.00 program with a license comment before its version directive, a single color output, and `ids: false` on program creation. Draw it with `ids: true` into a color-and-ID target. The regex rejects the valid preamble, so the device enables both attachments and WebGL rejects the draw for its missing output at location 1. The same shader without the comment draws its color. The scanner already reports the version after parsing the preamble.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: version detection bypasses the GLSL scanner
- confidence: sure

## Creating a single-sampled target on a genuinely lost context throws
- where: packages/renderer/src/gpu/webgl/glTargets.ts:148 (createTarget)
- scenario: Call createTarget for an ordinary single-sampled 4×4 target when a real context is lost. createTexture returns null and the texture helper throws before the target's lost-context framebuffer handling runs. The GlTarget contract and the existing lost-context allocation test expect an inert target. That test simulates loss in the status methods while leaving createTexture able to allocate.
- evidence: read
- severity: low
- fix:
- size: function
- cause: attachment creation precedes the lost-context path
- confidence: sure

## A resolve between frames can disable another canvas user's scissor
- where: packages/renderer/src/gpu/webgl/glCache.ts:223 (suspendScissor)
- scenario: After a Weasel pass with no scissor, a second user of the shared context enables scissoring for a tile. An out-of-pass resolve disables the test and restores it only if Weasel's cache believed it was already enabled. The second user's next draw spills outside the tile. A resolve needs its own unscissored copy and should restore the actual incoming scissor afterward.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/glTargets.ts
- size: function
- cause: temporary state change restores cached state across ownership changes
- confidence: sure

## Missing vertex attributes inherit constants left by another canvas user
- where: packages/renderer/src/gpu/webgl/WebGLDevice.ts:278 (draw)
- scenario: Another user of the shared context sets a constant attribute with vertexAttrib4f. On the next Weasel frame, a custom vertex shader reads that location from geometry which leaves it disabled. The VAO does not own the constant value, so the shader sees the previous user's value. WebGPU explicitly supplies the default (0, 0, 0, 1) for this same geometry and shader combination.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/GlProgram.ts, packages/renderer/src/gpu/webgl/glResources.ts
- size: design
- cause: frame reset omits generic vertex attribute values
- confidence: sure

## WebGL drops writes through a single-member uniform's wrapper name
- where: packages/renderer/src/gpu/webgl/GlProgram.ts:329 (readLinkedUniforms)
- scenario: In a reflected custom program declare `struct Tint { vec4 value; }; uniform Tint u_tint;` and use `u_tint.value` in the fragment shader. A caller supplying the documented flat value under `u_tint` gets neither a type from uniformType nor a write through set. The linker reports `u_tint.value`, and the WebGL backend records only that spelling. Setting `u_tint` should reach the member for this single-member case.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgl/linkedUniforms.ts
- size: design
- cause: link reflection does not resolve wrapper names
- confidence: sure

## Files read

packages/renderer/src/gpu/webgl/GlProgram.ts
packages/renderer/src/gpu/webgl/WebGLDevice.ts
packages/renderer/src/gpu/webgl/bitmapCanvas.ts
packages/renderer/src/gpu/webgl/contextAttributes.ts
packages/renderer/src/gpu/webgl/fragmentOutputs.ts
packages/renderer/src/gpu/webgl/glCache.ts
packages/renderer/src/gpu/webgl/glResources.ts
packages/renderer/src/gpu/webgl/glStages.ts
packages/renderer/src/gpu/webgl/glTargets.ts
packages/renderer/src/gpu/webgl/glUniformTypes.ts
packages/renderer/src/gpu/webgl/linkedUniforms.ts
packages/renderer/src/gpu/webgl/openWebGL.ts
packages/renderer/src/gpu/webgl/uniformUpload.ts

<!-- done: 5 findings, files read: 13 -->
