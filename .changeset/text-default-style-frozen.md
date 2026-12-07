---
'@weasel-js/text': patch
---

`DEFAULT_TEXT_STYLE` is frozen, and `resolveTextStyleInto` throws a `TypeError` when handed it, as `resolveTextStyle` returns it for no style, so a scratch style can no longer overwrite the defaults every unstyled node inherits.

Resolve into a copy instead: `resolveTextStyleInto({ ...DEFAULT_TEXT_STYLE }, style)`.

<!-- entry: fix behavior -->
