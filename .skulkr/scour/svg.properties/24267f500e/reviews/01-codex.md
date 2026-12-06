# svg.part2_3 single-pass review

Reviewed Weasel main at `5b3525567b6e4139329653e2fd28697547e90a88`. The static pass focused on clip geometry, gradient inheritance, image sizing, and style property handling.

## Findings

- **A hidden clip shape still contributes clipping geometry** (existing ledger finding, still present). `packages/svg/src/readClips.ts:35` selects supported children by tag and line 49 lowers the selected child without checking its display or visibility. A clip whose only shape is hidden can consequently import with that shape's outline instead of its intended empty coverage.

No new distinct finding confirmed in this pass.
