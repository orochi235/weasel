---
"@weasel-js/core": major
---

`OrderedAdapter` requires the parent lookup that reorder and move-to-index use.

Implement `getParent(id)` on custom adapters. Flat stores can use `getParent: () => null`.

<!-- entry: breaking api -->
