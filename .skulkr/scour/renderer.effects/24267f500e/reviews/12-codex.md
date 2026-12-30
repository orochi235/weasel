## Released effect targets for distinct sizes can exhaust GPU memory in one frame
- where: packages/renderer/src/effects/EffectTargets.ts:54 (acquire)
- scenario: Render a document with twenty sibling panels of slightly different large sizes, all with a two-pass blur. Each panel has finished compositing before the next starts, so only three scratch targets need to be live at once. When the panel dimensions land in distinct 64-pixel buckets, the pool allocates three more targets per panel and keeps every released target. Twenty distinct sizes averaging 1920 × 1080 keep about 950 MiB of color and stencil attachments on WebGL, and the pool retains them across repeated frames. A GPU with insufficient memory can fail target creation even though the simultaneous scratch requirement is about 48 MiB.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: exact-size reuse with no byte limit or eviction of free targets
- confidence: sure

## An effect program can typecheck as a bounded shader command and paint the whole viewport
- where: packages/renderer/src/effects/types.ts:9 (EffectProgramHandle)
- scenario: Register a GLSL effect whose fragment returns a constant opaque tint and pass the returned handle as the program of a `kind: 'shader'` command with a 20 × 20 bounds rectangle. The handle extends `ShaderProgramHandle`, so this compiles. On a frame where the command is drawn, its effect vertex shader uses the quad's clip-space positions directly, and therefore fills the viewport. A bounded shader command promises to paint its bounds, so the API should reject the effect handle there or support those bounds.
- evidence: read
- severity: low
- fix: packages/renderer/src/DrawCommand.ts, packages/renderer/src/shaders/registerProgram.ts
- size: design
- cause: program handle types permit the effect vertex stage on bounded shader draws
- confidence: sure

## Files read

packages/renderer/src/effects/EffectTargets.ts
packages/renderer/src/effects/builtins.ts
packages/renderer/src/effects/composite.ts
packages/renderer/src/effects/compositeOp.ts
packages/renderer/src/effects/effectPrelude.ts
packages/renderer/src/effects/types.ts
packages/renderer/src/glyphCorners.ts
packages/renderer/src/glyphOutlineMesh.ts

<!-- done: 2 findings, files read: 8 -->
