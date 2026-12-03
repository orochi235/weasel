---
'@weasel-js/storage': patch
---

`pickFile` resolves null at once, with a warning, when called without a user gesture rather than waiting for a picker the browser never opens.

<!-- entry: fix -->
