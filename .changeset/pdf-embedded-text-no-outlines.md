---
"@weasel-js/pdf": patch
---

Text in an embedded face keeps its strokes, faked bold, and dash limit in a PDF export when the font source gives no outlines.

The contours are read from the embedded font.

<!-- entry: fix visual -->
