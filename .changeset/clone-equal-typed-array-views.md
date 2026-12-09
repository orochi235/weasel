---
'@weasel-js/storage': patch
---

`cloneEqual` compares a typed array or `DataView` by its whole buffer and its offset in it, as a structured clone keeps them, so a record cache hears a foreign write that moves a view.

<!-- entry: fix -->
