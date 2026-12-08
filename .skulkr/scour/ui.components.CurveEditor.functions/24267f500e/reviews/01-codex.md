# ui.components.CurveEditor_2 single-pass review

Reviewed Weasel main at `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. The static pass focused on anchor constraints and edits, hit testing, and function curve rendering.

## Findings

- **Inserting a strict function anchor can place it beyond the visible plot** (low). `packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:171` advances a new point to maintain its gap from the left neighbor, then checks only the layer's x bound and the next anchor. If a custom x clamp extends beyond the plot and the last anchor is near the plot edge, the gap adjustment can push the inserted point outside the plot even though the press was inside it.
