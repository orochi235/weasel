---
'@weasel-js/paint-kinds': minor
'@weasel-js/ui': minor
---

A registered paint kind's `Editor` and `MeshEditor` take an `owner`, and `GradientEditor` and `PaintInput` pass theirs, so an edit begun on one paint ends when the host switches to another

`PaintKindEditorProps.owner` and `MeshEditorProps.owner` are optional; an `Editor` of your own should hand it to the edit state it keeps, as `MeshEditor` does.

<!-- entry: fix api -->
