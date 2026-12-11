# diagram-formats_2 — Codex single pass

Reviewed Weasel main at f93b57052d15f2a0fa558948cf98622d4121b6c0. Static review of diagram JSON, scene conversion, layout geometry, export helpers, chart and sequence page adapters, templates, and the area's test support. Two distinct findings.

## Blank headers can unfold diagrams on save and reopen

`packages/diagram-formats/src/sceneReaders.ts:178` reconstructs a header only from a rendered text child. The scene builder can omit that child for empty header text while retaining the header band and the folded rows. The reader then writes the hidden rows without their preceding header. On reopen, the builder requires a header as the first row to reinstate the collapsed state, so the shape expands and its geometry changes. Recover a blank header from the band when there is no header text child.

## Plot JSON import can report success for incomplete chart data

`packages/diagram-formats/src/jsonPageData.ts:58` validates the outer chart lists and their entries' object shape. Required chart data inside those entries can still be absent, so the JSON reader can accept a damaged file that the chart renderer cannot draw. Validate the required chart fields before returning a usable document and report which page needs correction.
