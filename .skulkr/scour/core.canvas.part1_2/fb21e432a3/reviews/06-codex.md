# Weasel single-pass review of core.canvas.part1_2

Reviewed Weasel `main` at `09bf3ddf16daff28fe8ff832eb682be5658086ad`. Scope is the 29 files assigned to this Skulkr area.

| Pass | Focus | Distinct findings |
| --- | --- | ---: |
| 1 | Canvas backend and rendering, layer composition, bounds, and pixel sampling | 1 |

## D1. The eyedropper can sample beyond the final backing pixel

- Where `packages/core/src/canvas/layerSample.ts:55` (`planLayerSample`)
- Severity low
- Scenario The CSS width is 101 pixels and the device ratio is 1.25. The backing buffer rounds to 126 pixels. At a CSS x coordinate of 100.9, the sample uses device column 126, one past the final column of the actual canvas. A layer that extends beyond the canvas can yield a different sampled color than the visible edge.
- Evidence Static arithmetic and source trace. The plan tests the CSS bounds then floors the scaled coordinate, while the canvas backing size rounds the scaled extent. No browser probe.

Stopped after the requested single pass.
