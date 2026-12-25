---
'@weasel-js/measure': minor
---

Shift-dragging a measurement's end turns it at the measure tool's `angleStep`, the step it was drawn at

`Measurements` has an optional `angleStep` cell, which `useMeasureTool` writes and the end drag reads on every move; a binding's own `angleStep` param still comes first.

<!-- entry: fix api -->
