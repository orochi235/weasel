---
'@weasel-js/core': patch
---

Deleting a group and then one of its children in the same batch undoes cleanly on an adapter without `getRemovalClosure`.

<!-- entry: fix -->
