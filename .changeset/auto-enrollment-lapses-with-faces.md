---
"@weasel-js/font": patch
---

A family the `canvas` fallback policy enrolled on its own leaves `listCanvasFonts` once its last face leaves the face cache, so a font field typed into no longer grows the list without end.

<!-- entry: fix behavior -->
