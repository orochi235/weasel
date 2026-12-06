---
'@weasel-js/forge': patch
---

A component's API table shows `| null` on every prop whose type allows null, inherited and generic props included, and leaves out the `| undefined` an optional prop already implies.

<!-- entry: fix -->
