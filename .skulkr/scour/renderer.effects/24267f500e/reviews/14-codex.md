## Effect reach cannot describe a local pass that paints transparent pixels
- where: packages/renderer/src/effects/types.ts:29 (Effect.reach)
- scenario: Wrap a small shape in the documented `dither({ blank: [255, 255, 255, 255] })` effect. The pass reads only the current pixel, so it declares reach 0, but it writes opaque white on transparent samples. The renderer treats the reach as an output bound, cropping the pass to a rounded window around the shape and culling it when the shape leaves view. The blank color should cover the effect's target wherever the shader evaluates transparent input. The API needs to distinguish bounded sampling from preserving transparent pixels.
- evidence: read
- severity: medium
- fix: packages/dither/src/gpu/dither.ts, packages/renderer/src/draw/groupEffects.ts, packages/renderer/src/paintedBounds.ts
- size: design
- cause: sampling radius doubles as output bound
- confidence: sure

## A zero-strength vignette cuts off pixels a later blur needs
- where: packages/renderer/src/effects/builtins.ts:118 (vignette)
- scenario: Put a red strip just above the drawing buffer in a group with `[...vignette({ amount: 0 }), ...blur({ radius: 6 })]`. The vignette shader returns its input unchanged, but its unset reach makes the group render into a buffer confined to the visible frame. The strip is clipped before the blur and no red reaches the top edge. Blur by itself preserves the offscreen margin and shows red at that edge.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: identity effect declares unbounded reach
- confidence: sure

## The group composite loses transparent image texels that an alpha bias should reveal
- where: packages/renderer/src/effects/effectPrelude.ts:64 (COMPOSITE_FRAG_SRC)
- scenario: Draw an image with transparent holes under a group color matrix that adds positive alpha. A plain group reveals the texels inside the image rectangle. Set `isolate: true` and the composite forces their alpha back to zero, leaving the holes. The composite needs coverage to tell an image's transparent texels from pixels outside the image.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgsl/composite.ts, packages/renderer/src/draw/groupEffects.ts, packages/renderer/src/effects/EffectTargets.ts
- size: design
- cause: source alpha used as coverage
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
