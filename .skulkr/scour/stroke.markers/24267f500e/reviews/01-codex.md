# stroke_1 single-pass review

Reviewed Weasel main at `5b3525567b6e4139329653e2fd28697547e90a88`. The static pass checked marker placement and insets, aligned strokes, offsets, scale conversion, and stroke-edge queries.

## Findings

- **Stroke edge hit testing includes trimmed-away geometry** (existing ledger finding, still present). `packages/stroke/src/strokeEdge.ts:71` walks all flattened segments without applying stroke trim. The width-edit tool uses this query, so it can offer an edge on a section the stroke no longer paints. Dash gaps are likewise present in the edge query's uncut path.

No new distinct finding confirmed in this pass.
