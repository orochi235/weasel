---
'@weasel-js/font': patch
---

`enableLocalFontOutlines` and `refreshCanvasFont` match family names caselessly as CSS does, so `STRASSE` finds `Straße`.

<!-- entry: fix -->
