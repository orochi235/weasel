# svg.part2_2 single-pass review

Reviewed Weasel main at `5b3525567b6e4139329653e2fd28697547e90a88`. The static pass focused on document traversal, nested text positioning, and paint transformations.

## Findings

- **Import can show artwork hidden by the outer SVG element** (medium). `packages/svg/src/parse.ts:109` starts the ordinary visibility-aware traversal at the root's children. The visibility check at line 216 applies to each child but the root never passes through it. Since `display` is not inherited, an outer SVG with `display: none` can import visible descendants even when hidden content should be omitted.
- **The earlier lost-root-opacity finding no longer matches main.** The import now wraps parsed children with the root opacity at line 119.
