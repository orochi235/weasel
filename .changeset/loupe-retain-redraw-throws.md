---
'@weasel-js/loupe': patch
---

A canvas source whose `requestRedraw` throws on `retain()` is left unheld, so the next reader asks for a redraw again.

<!-- entry: fix -->
