---
'@weasel-js/quantity': patch
---

`fieldLocale` checks a locale again after a display kind is registered or released, so a temporary registration no longer leaves fields in that locale using `en-US` separators.

<!-- entry: fix -->
