# Weasel single-pass review of core.canvas.part2_2

Reviewed Weasel `main` at `09bf3ddf16daff28fe8ff832eb682be5658086ad`. Scope is the 26 files assigned to this Skulkr area.

| Pass | Focus | Distinct findings |
| --- | --- | ---: |
| 1 | Scene picking, preview publication, render readback, and canvas adapters | 1 |

## D1. An oversized readback rectangle can extend outside its view

- Where `packages/core/src/canvas/readback.ts:14` (`regionAround`)
- Severity low
- Scenario Request a 32-pixel-wide loupe sample for a view tile that is only 20 device pixels wide. The helper clamps the origin to the tile edge and keeps the 32-pixel width. The result extends 12 pixels into the adjacent tile or beyond the canvas, even though the helper promises a rectangle contained in the target.
- Evidence Static trace. The clamp limits position alone and returns the original dimensions. No browser probe.

Stopped after the requested single pass.
