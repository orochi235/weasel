---
'@weasel-js/history': patch
---

`Journal.cancel` restores the selection the journal opened under, even after its first edit was undone or a suspended journal inside it wrote first.

<!-- entry: fix -->
