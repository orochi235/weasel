---
'@weasel-js/diagram-formats': minor
'@weasel-js/diagram': minor
---

A DOT node placed by `pos` whose label grows it stays centered on its `pos` when the file is read with a text measure: `DIAGRAM_DOT.read(text, { measure })`, or `readDocument`'s new fourth argument.

`ReadOptions` carries the measure, and `dataNodeSize` from `@weasel-js/diagram` answers the size a data node is drawn at. Without a measure, a node is centered at its least size, as before.

<!-- entry: fix api -->
