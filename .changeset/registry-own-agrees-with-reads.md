---
'@weasel-js/registry': patch
---

A child registry's `own` answers the same as its `get` and `entries` while its parent's listeners run, before and after the child copies an id its parent dropped

<!-- entry: fix -->
