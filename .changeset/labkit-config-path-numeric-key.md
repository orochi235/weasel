---
'@weasel-js/labkit': patch
---

A typed labkit `setConfig` accepts the path of a setting with a numeric key, as `'0'` for `f.schema({ 0: f.number(1) })`.

<!-- entry: fix -->
