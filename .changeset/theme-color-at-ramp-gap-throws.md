---
'@weasel-js/theme': patch
---

`colorAt` on a ramp list throws when the resolved theme has no token for the step it lands on, as it does for any other item nothing answers, rather than returning `undefined`.

<!-- entry: fix -->
