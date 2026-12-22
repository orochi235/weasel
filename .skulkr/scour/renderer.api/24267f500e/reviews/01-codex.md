# renderer.part1_1 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. The static pass covered draw command contracts, renderer frame and resource ownership, and batch buffer reuse.

## Findings

- **Failed ID frames can strand offscreen effect targets** (existing ledger finding, still present). `packages/renderer/src/WeaselRenderer.ts:280` runs the shared ID-frame setup and cleanup without reclaiming the effect target pool. The color render reclaims the pool at line 215. If an effect group's draw fails after borrowing a target and before returning it, later ID-only requests cannot reuse that target. Repeated failures can grow GPU allocation until a color render or disposal.

No new distinct finding confirmed in this pass.
