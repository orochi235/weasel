# renderer.shaders_2 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. The static pass checked GLSL paint and glyph shaders, coverage math, and the shader rewrite for picking IDs.

## Findings

- **The picking rewrite can collide with a shader's existing helper name** (existing ledger finding, still present). `packages/renderer/src/shaders/idOutput.ts:50` checks two injected identifiers, while line 58 also assigns the name `weasel_main` to the user's entry point. A legal shader that already declares a no-argument helper of that name can fail compilation after the rewrite.
- **Pattern opacity is applied at a different stage from gradient opacity** (existing ledger finding, still present). `packages/renderer/src/shaders/patternFill.ts:45` passes unscaled texel alpha through the group color matrix and multiplies by paint opacity afterward. `packages/renderer/src/shaders/gradFill.ts:65` multiplies alpha first. A color matrix with alpha bias or mixing can give different coverage for equivalent pattern and gradient paints.

No new distinct finding confirmed in this pass.
