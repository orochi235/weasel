---
'@weasel-js/theme': patch
---

A theme whose axis names differ only by case, or that names an axis `Theme` or `Variant`, is refused with the reason.

HTML lowercases attribute names, so each pair would share one `data-wzl-*` attribute.

<!-- entry: fix -->
