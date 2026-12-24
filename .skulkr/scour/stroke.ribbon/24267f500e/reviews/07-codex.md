# stroke_3 single-pass review

Reviewed Weasel main at `5b3525567b6e4139329653e2fd28697547e90a88`. The static pass focused on stroke metrics, ribbon joins, nibs, insets, and stroke tessellation.

## Findings

- **Large finite transforms can still lose their screen-space stroke metric** (existing ledger findings, still present). `packages/stroke/src/tessellate/metric.ts:65` computes the determinant directly, which can overflow for a large uniform scale. Line 69 also squares coefficients before dividing, so a large anisotropic coefficient can overflow even when the determinant is finite. The resulting zero scale or nonfinite metric can prevent a correctly sized screen-space stroke.

No new distinct finding confirmed in this pass.
