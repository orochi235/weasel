---
"@weasel-js/menu": patch
---

A text row redrawn with a shorter `maxLength` holds its text cut to that length

`textValue` never reads longer than the row's `maxLength` after `setEntries`; the cut text is not written, and the next `setText` of it still reaches the row's `set`.

<!-- entry: fix -->
