## A superseded WebGPU replacement can still reject its registration promise
- where: packages/renderer/src/shaders/CustomPrograms.ts:81 (settled)
- scenario: Draw a valid WGSL program, register a replacement with a fragment body that references an undeclared name, and start registerProgramAsync. Before the GPU reports the error, replace the source again and call registerProgram for the new source. Discarding the first candidate clears its trial and deletes it, but its waiter still calls WgpuProgram.settle after compilation and rejects with the discarded candidate's error. The public registerProgramAsync contract says a superseded replacement resolves.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: function
- cause: compilation failure propagated after trial cancellation
- confidence: sure

## Readiness reports completion while a custom WebGPU draw's pipeline is still unanswered
- where: packages/renderer/src/shaders/CustomPrograms.ts:255 (programsReady)
- scenario: Await the first registration of a WGSL shader on an otherwise idle renderer, then issue its first draw and immediately ask renderer.programsReady(). The draw starts a pipeline and puts its answer in WgpuProgram.unsettled, but the installed program's ready() only checks module compilation when it has no trial. The renderer can answer true before learning whether that draw's pipeline was accepted, despite its documented promise to include every started pipeline.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: function
- cause: regular readiness checks omit unsettled pipelines
- confidence: sure

## A long flat GLSL preprocessor expression can overflow the JavaScript stack
- where: packages/renderer/src/shaders/glslInteger.ts:86 (run)
- scenario: Register a GLSL shader with a generated feature-count predicate such as `#if 0 + 1 + 1 + ... > 0`, with tens of thousands of terms. This stays below the scanner's token budget and requires no nested parentheses. The parser makes one left-deep node per addition, and evaluation recurses down that entire spine. Registration can fail with a JavaScript RangeError while rewriting GLSL, when the scanner should evaluate the predicate or leave the shader for the driver.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded evaluation recursion over left-associative operators
- confidence: likely

## Files read

packages/renderer/src/shaders/CustomPrograms.ts
packages/renderer/src/shaders/ShaderProgram.ts
packages/renderer/src/shaders/batchFill.ts
packages/renderer/src/shaders/builtinPrograms.ts
packages/renderer/src/shaders/customPrelude.ts
packages/renderer/src/shaders/glslInteger.ts

<!-- done: 3 findings, files read: 6 -->
