---
"@weasel-js/editing": minor
"@weasel-js/path-tools": minor
---

Boolean pieces preserve rich-text run colors and separately painted stroke heads.

`BooleanSource.parts` exposes regions with distinct paints. `previewBooleanPiece` and `ShapeBuilderFace.parts` show the painted paths a custom piece will make. Whole-shape operations use the topmost source's main paint.

<!-- entry: fix visual api -->
