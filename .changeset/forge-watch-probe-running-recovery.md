---
'@weasel-js/forge': patch
---

`watchProbe()`'s warning describes the `watchRecovery()` copy that runs, so a config's own `watchRecovery({ quietMs: Infinity })` after `forge()` no longer promises edits within seconds.

<!-- entry: fix -->
