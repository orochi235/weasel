# renderer.part2_1 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. The static pass checked paint-kind lookup, scratch and bake resources, paint coordinate conversion, painted bounds, and pattern command assembly.

## Findings

- **A memoized command can retain unresolved bounds coordinates after a paint kind loads** (existing ledger finding, still present). `packages/renderer/src/paintToLocalUnits.ts:24` returns the original paint when the extension's converter is unavailable. `packages/renderer/src/patterns/commandPaint.ts:15` uses that conversion while constructing the draw command. A caller that keeps the command across registration keeps its unresolved bounds coordinates until it rebuilds the command, so the custom paint can render in the wrong position or at the wrong size.

No new distinct finding confirmed in this pass.
