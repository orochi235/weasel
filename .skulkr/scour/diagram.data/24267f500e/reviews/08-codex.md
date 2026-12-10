# diagram.part1_4 — Codex single pass

Reviewed Weasel main at 8ae91537ceade8d22f17bf42201d4db12559feae. Static review of diagram data, styling, editing and tool wiring, page splits, and viewport fitting.

## Fit can clip the corners of rotated shapes

`packages/diagram/src/diagramFit.ts:34` combines each world pose's rectangle directly. The pose's angle does not expand the rectangle used for fitting. A rotated body, especially a wide one, can extend beyond that rectangle and be cut off even after Fit. Compute enclosing world-space bounds for rotated bodies before fitting or bounding the view.
