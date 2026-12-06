---
'@weasel-js/forge': patch
---

`watchRecovery()` checks the modules a server renders as well as those it sends the browser, so an unreported edit to a module only SSR imports reaches the next render.

<!-- entry: fix -->
