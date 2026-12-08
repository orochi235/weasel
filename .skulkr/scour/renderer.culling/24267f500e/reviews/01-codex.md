# renderer.part1_3 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. The static pass checked context resources, draw culling and dispatch, batch and stream handling, and shadow generation.

## Findings

- **Blurring a translucent box shadow can increase its peak opacity** (medium). `packages/renderer/src/dropShadow.ts:79` reuses the supplied shadow color for every layer. The coverage values at line 66 produce the intended falloff over an opaque color, but each overlapping layer also blends the color's own alpha into the destination. Where all seven layers overlap, a 50% alpha color reaches about 79% alpha. The hard-edge path paints the color once at 50%, so changing blur alone can make the shadow's center darker. HUD CSS box shadows use this helper.
