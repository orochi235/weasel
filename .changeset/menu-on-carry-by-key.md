---
'@weasel-js/menu': patch
---

`onCarry` pairs a redrawn row by its key alone, as the highlight follows it, so a row redrawn as another kind is no longer reported as gone

A reader that needs the row to keep its kind checks `kind` on the row it is handed.

<!-- entry: fix behavior -->
