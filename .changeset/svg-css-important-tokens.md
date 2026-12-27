---
'@weasel-js/svg': patch
---

`parseSvg` honors an `!important` written with escapes, and reads an escaped `!` before `important` as part of the value.

<!-- entry: fix -->
