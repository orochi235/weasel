---
"@weasel-js/core": major
---

Batch adapters share one optional history label contract.

If your adapter implements `applyOps`, handle an omitted label. The scene adapter applies each operation through its scene method when the label is absent.

<!-- entry: rank=10 breaking fix -->
