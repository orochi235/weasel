---
'@weasel-js/theme': patch
---

`parseTokenValue` reads a font family's hex escape that names no character, such as `\ffffff` or `\0`, as U+FFFD the way CSS does, instead of throwing.

<!-- entry: fix -->
