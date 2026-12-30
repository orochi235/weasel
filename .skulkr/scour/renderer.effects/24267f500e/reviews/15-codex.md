## The WGSL README’s whole-module rule fails for effects
- where: packages/renderer/src/effects/types.ts:77 (registerEffect)
- scenario: A caller follows the renderer README’s “Writing WGSL” rule that a module with its own vertex entry point is compiled as is, and registers a complete effect module exporting `weasel_vs` and `weasel_fs`. Registration unconditionally wraps the module with another pair of those entry points and an `effect(in)` call, so WebGPU cannot compile it. The README should scope that rule to the APIs that accept whole modules, or effect registration should support the documented form.
- evidence: read
- severity: low
- fix: packages/renderer/README.md
- size: line
- cause: whole-module documentation does not distinguish effect registration
- confidence: sure

## Released effect targets accumulate without a GPU memory budget
- where: packages/renderer/src/effects/EffectTargets.ts:63 (release)
- scenario: On a 3840 × 2160 drawing buffer, render a frame containing 32 sibling blurred panels whose effect windows have different rounded widths between 1536 and 3520 and the same rounded height of 1536. Each panel finishes and returns its targets before the next panel starts. The pool nevertheless keeps two color-and-stencil targets per width, amounting to more than 1 GiB of attachment storage. Rendering the same panels every frame keeps every target live and can exhaust GPU memory. The renderer only needs two targets concurrently for this sequence, so released targets should be subject to a retention budget.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: exact-size reuse with uncapped retention of released targets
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
