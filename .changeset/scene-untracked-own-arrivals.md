---
"@weasel-js/core": patch
---

`scene.untracked` inside a `batch` settles the layout its writes cause before it returns, unrecorded, so undoing the batch no longer reverses that arrangement, and a caught throw inside it leaves no layout change pending in the batch.

<!-- entry: fix -->
