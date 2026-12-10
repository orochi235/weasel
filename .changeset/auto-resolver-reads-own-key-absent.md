---
'@weasel-js/labkit': patch
---

An `.auto(fn)` resolver reading its own key gets `undefined`, as `key in c` already said, so it can fall back on another value instead of throwing `auto resolver cycle`.

<!-- entry: fix behavior -->
