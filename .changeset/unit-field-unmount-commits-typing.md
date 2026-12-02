---
'@weasel-js/ui': patch
---

A `UnitField` removed while someone is typing in it commits the text as blur would, so a value previewed through `onInput` is either committed or given back.

<!-- entry: fix -->
