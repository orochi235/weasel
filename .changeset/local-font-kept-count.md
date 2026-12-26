---
"@weasel-js/font": patch
---

`enableLocalFontOutlines` counts in `kept` only the app's own registrations still in place when it returns, as `faces` already did for its own.

<!-- entry: fix -->
