---
'@weasel-js/paint-kinds': minor
'@weasel-js/ui': minor
---

A paint kind's `Editor` and `MeshEditor` take an `owner`, so an edit begun on one paint ends when the host switches to another

`GradientEditor` and `PaintInput` pass theirs. `PaintKindEditorProps.owner` and `MeshEditorProps.owner` are optional; an `Editor` of your own should hand it to the edit state it keeps, as `MeshEditor` does.

<!-- entry: fix api -->
