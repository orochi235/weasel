---
'@weasel-js/svg': patch
---

An invalid `animation-*` longhand, such as `animation-iteration-count: auto`, is ignored on import and the `animation` shorthand's value kept, rather than importing an endless loop or a default.

<!-- entry: fix data -->
