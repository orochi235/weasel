---
'@weasel-js/registry': patch
---

A reflectable keyed by an object with no prototype registers a clashing value in development, as in production, rather than throwing while warning of it.

<!-- entry: fix -->
