---
"@weasel-js/path-tools": patch
---

Broken constraint links show in every view of a canvas, such as an inset `CanvasView` with its own camera, drawn through that view's camera, and not in a view that hides the linked paths' layer.

`createConstraintLinkMarks` now carries its layer as the entry's `overlay` rather than registering it in `attach`.

<!-- entry: fix visual -->
