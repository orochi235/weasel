---
'@weasel-js/cursor': patch
---

A cursor fallback's unquoted `url(…)` may hold backslash escapes, such as `url(a\(b.png)`, as the browser reads it.

<!-- entry: fix -->
