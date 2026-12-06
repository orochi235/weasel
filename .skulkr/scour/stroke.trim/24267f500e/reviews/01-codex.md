# stroke_4 single-pass review

Reviewed Weasel main at `5b3525567b6e4139329653e2fd28697547e90a88`. The static pass focused on trim resolution, curve and ribbon clipping, stroke width metadata, and SVG trim parity.

## Findings

- **Exported trimmed strokes can lose cap dots that the canvas keeps** (medium). `packages/stroke/src/trim/trimmedPath.ts:43` drops zero-length runs within the selected trim span. The canvas ribbon path explicitly preserves those runs at `packages/stroke/src/trim/windowPolylines.ts:47`. A zero-length segment painted as a round or square cap dot can therefore appear on canvas and disappear from the native-stroke SVG output, which uses `trimmedPath`.
