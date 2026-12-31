## An alpha-raising color matrix loses fully transparent painted geometry in an effect group
- where: packages/renderer/src/effects/effectPrelude.ts:64 (COMPOSITE_FRAG_SRC)
- scenario: Draw a solid red rectangle with fill opacity 0 in a group whose color matrix adds 0.5 to alpha. A direct draw maps the rectangle's straight color and paints it with alpha 0.5. Add a copy effect and the rectangle disappears because the composite treats every texel with source alpha 0 as unwritten. Keeping unwritten pixels clear also requires distinguishing covered transparent pixels from the cleared buffer.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgsl/composite.ts, packages/renderer/src/draw/groupEffects.ts, packages/renderer/src/draw/idComposite.ts, packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts
- size: design
- cause: source alpha used as a coverage mask
- confidence: sure

## Text strokes accept marker heads that glyph rendering silently discards
- where: packages/renderer/src/glyphOutlineMesh.ts:68 (outlineGroupStrokeMesh)
- scenario: Give a resolved text run a painted outline stroke with `markerMid: 'arrow'` and render an outlined capital A. The text stroke type accepts the marker, and glyph stroke generation forwards the stroke to `outlineStrokeMesh`, which clears all three marker fields before tessellation. The text stroke type should reject marker heads if glyphs do not support them.
- evidence: read
- severity: low
- fix: packages/text/src/runs/resolveRuns.ts, packages/text/src/textStyle.ts, packages/text/src/runs.ts, packages/renderer/src/cache/outlineStrokeMeshCache.ts
- size: design
- cause: text exposes path-only stroke fields
- confidence: sure

## An effect handle typechecks as a shader command but does not receive the shader command's source
- where: packages/renderer/src/effects/types.ts:9 (EffectProgramHandle)
- scenario: Store the handle from a registered copy effect in a `kind: 'shader'` command with regular bounds and an empty uniforms object. The handle extends the shader-command handle type, so the command typechecks. The shader-command draw supplies its bounds and transform but never binds a group's surface to the effect's `u_source`. The registered effect vertex stage also draws in clip space. The two handle types should prevent this use of an effect as a shader command.
- evidence: read
- severity: low
- fix: packages/renderer/src/DrawCommand.ts, packages/renderer/src/shaders/registerProgram.ts
- size: design
- cause: effect handle is assignable to the shader-command handle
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

<!-- done: 3 findings, files read: 8 -->
