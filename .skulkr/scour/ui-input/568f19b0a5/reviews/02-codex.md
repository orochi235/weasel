# ui-input single-pass review

Reviewed Weasel main at `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. The static pass focused on keyboard navigation, selection and reorder, and numeric sweep mechanics.

## Findings

- **Horizontal grid navigation can disagree with the visible item order** (existing ledger finding, still present). `packages/ui-input/src/grid.ts:170` passes the enabled array in numeric index order to the horizontal navigation routine. A grid that supplies rows in another reading order can move focus to an unexpected item with Left, Right, Home, or End.
- **A finite sweep can emit a nonfinite intermediate value** (existing ledger finding, still present). `packages/ui-input/src/sweep.ts:101` multiplies a finite span by the sample index before dividing. The intermediate product can overflow even though the intended sample lies between finite endpoints.

No new distinct finding confirmed in this pass.
