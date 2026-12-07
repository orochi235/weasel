---
'@weasel-js/editing': patch
---

The eyedropper hands a pixel sample that arrives late to the `onPick` of the click that asked for it, not to one the host passed since.

<!-- entry: fix -->
