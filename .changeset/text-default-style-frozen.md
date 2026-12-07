---
'@weasel-js/text': patch
---

`DEFAULT_TEXT_STYLE` is frozen, so resolving a style into it throws rather than changing every unstyled node's defaults. `resolveTextStyleInto` throws a `TypeError` for it, which `resolveTextStyle` returns for no style.

Resolve into a copy instead: `resolveTextStyleInto({ ...DEFAULT_TEXT_STYLE }, style)`.

<!-- entry: fix behavior -->
