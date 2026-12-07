---
'@weasel-js/clock': patch
'@weasel-js/labkit': patch
---

A clock's `reset` opens at the `rate` its last declaration gives, so a trial whose config changes its opening rate resets to the new one.

<!-- entry: fix -->
