# svg.part2_1 single-pass review

Reviewed Weasel main at `5b3525567b6e4139329653e2fd28697547e90a88`. The static pass focused on length resolution, shape lowering, visibility, and paint inheritance.

## Findings

- **Older viewport-unit findings no longer match main.** `packages/svg/src/lengths.ts:25` finds viewports on symbol and marker ancestors, and line 159 resolves viewport units against the document's viewport environment.
- **Older hidden-text and current-color findings no longer match main.** `packages/svg/src/hiddenElement.ts:24` descends through nested text runs, including links and text paths, and `packages/svg/src/groupPaint.ts:25` recognizes a child's own color as overriding inherited `currentColor` paint.

No new distinct finding confirmed in this pass.
