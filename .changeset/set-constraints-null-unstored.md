---
'@weasel-js/path-tools': patch
---

`setConstraints` answers `null` when the list was not stored, leaving the path and the selected mark alone

This happens when the canvas has no constraints extension or another extension refuses the edit. `constrainAnchors` and
`unconstrainAnchors` are disabled without the constraints extension.

<!-- entry: fix -->
