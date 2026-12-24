# renderer.shaders_1 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. The static pass checked program registration and compilation, batch shader inputs, and GLSL uniform declaration scanning.

## Findings

- **Uniform lookup can omit array slots from a conditional struct declaration** (existing ledger finding, still present). `packages/renderer/src/shaders/extractUniformNames.ts:214` keeps the first member with a given name when merging struct declarations across preprocessor branches. If the active branch declares a larger array under that name, the expansion at line 236 only visits the slots from the first declaration. Shader inputs in the later slots can then remain unset.

No new distinct finding confirmed in this pass.
