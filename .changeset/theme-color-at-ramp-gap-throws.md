---
'@weasel-js/theme': patch
---

`colorAt` on a ramp list throws when the resolved theme lacks the step's token, rather than returning `undefined`.

<!-- entry: fix -->
