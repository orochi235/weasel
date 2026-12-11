---
'@weasel-js/registry': patch
---

A child extension registry reports every id it holds through its parent, in `get`, `has`, `entries`, and its listeners, while the parent drops those ids, whatever order listeners run in.

<!-- entry: fix -->
