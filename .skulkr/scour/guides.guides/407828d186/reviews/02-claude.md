# Findings: guides.guides

## `siblingBounds` / `worldBoundsOf` measure pose boxes without stroke, while the kit's own snap sources and `deriveAlignmentGuides`' doc measure drawn boxes
- where: packages/guides/src/guides/alignment/sceneBounds.ts:30 (worldBoundsOf), :82 (siblingBounds)
- scenario: `siblingBounds` is documented (here and in `src/guides/README.md`) as "what an equal-spacing snap measures gaps between", and `worldBoundsOf` as "the world box each id is drawn in". Both return `visualBoundsViaDescriptor(frame.world(id))`, the pose box with no stroke. The package's own sources (`sources/targets.ts` `targetBoxes`) measure the same siblings through the session's `drawnBox` (stroke included), and `derive.ts`'s doc tells callers to pass `drawnAabbOf` boxes because the moving selection is measured with its stroke. Siblings with a 10px stroke measured via `siblingBounds` give gaps 10px wider than the ones `spacingSnapSource` finds and draws, and a consumer pairing `matchSpacing(drawnBoundsOfSelection, siblingBounds(...))` snaps to gaps off by half a stroke on each side. One question (what box a sibling offers for alignment/spacing) is answered two ways.
- evidence: read
- severity: medium
- fix: packages/guides/src/guides/alignment/sceneBounds.ts, packages/guides/src/sources/targets.ts
- size: function
- cause: scene readers use pose boxes, sources use drawn boxes
- confidence: likely

## `createGuidesLayer` has no way to hear `getGaps` change, so cleared gap marks can stay on screen
- where: packages/guides/src/guides/layer.ts:69 (createGuidesLayer)
- scenario: the layer's only `subscribe` is documented as hearing `getGuides` changes (`useGuides().subscribe`). `getGaps` (e.g. a held `matchSpacing` result) has no notice path. A consumer that clears its gaps when a drag is canceled with no scene change (Escape before any move commits, or a drag that ends where it started) gets no repaint, and the old equal-spacing markers stay drawn until something else repaints the canvas.
- evidence: read
- severity: low
- fix: packages/guides/src/guides/layer.ts
- size: line
- cause: subscription covers guides only
- confidence: likely

## `sameGuide` counts an explicit `span: undefined` as different from no `span`, so an equal guide records an undo step and re-renders
- where: packages/guides/src/guides/sameGuide.ts:6 (sameGuide)
- scenario: store holds `{ id: 'g', axis: 'x', offset: 10 }`; caller writes `{ id: 'g', axis: 'x', offset: 10, span: undefined }` (common when building a guide from an optional field, e.g. `{ ...g, span: maybeSpan }`). Key counts 3 vs 4 → not same. `createAddGuideOp`/`createReplaceGuideOp` don't return `'noop'`, so history gets an invisible undo step, and `useGuides.addGuide` writes a new list, re-renders and notifies subscribers — the exact cases the "equal guide changes nothing" fix (ae708f3, d4793c8) promised to skip.
- evidence: read
- severity: low
- size: line
- cause: key-count check treats undefined-valued keys as present
- confidence: sure

## Nearest-neighbor ties in gap measurement use exact `===`, so boxes whose edges differ by float noise lose their gap
- where: packages/guides/src/guides/alignment/spacing.ts:72 (measureGapSpans), :180-184 (ownGaps)
- scenario: box A at x 0..100; boxes B and C on its right, stacked vertically, both meant to start at 130, but C's x is `130.00000000000003` (from `0.1 + 0.2`-style arithmetic or a rotated/plane-mapped box). Only B counts as nearest; C is not blocked by B (B's lo is not `< g.max - EPS`), yet the A→C gap is never measured, and `ownGaps` likewise drops one of two neighbors tied within EPS. The equal-spacing markers then show one of two equal gaps, and a reference gap that should exist is missing. Every other comparison in the file uses `EPS`.
- evidence: read
- severity: low
- size: function
- cause: exact equality where the file otherwise uses EPS
- confidence: likely

## Files read
packages/guides/src/guides/alignment/derive.ts
packages/guides/src/guides/alignment/finite.ts
packages/guides/src/guides/alignment/index.ts
packages/guides/src/guides/alignment/match.ts
packages/guides/src/guides/alignment/sceneBounds.ts
packages/guides/src/guides/alignment/spacing.ts
packages/guides/src/guides/alignment/types.ts
packages/guides/src/guides/index.ts
packages/guides/src/guides/layer.ts
packages/guides/src/guides/ops.ts
packages/guides/src/guides/sameGuide.ts
packages/guides/src/guides/types.ts
packages/guides/src/guides/useGuides.ts

<!-- done: 4 findings, files read: 13 -->
