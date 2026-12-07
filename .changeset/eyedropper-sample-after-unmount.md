---
'@weasel-js/editing': patch
---

The eyedropper drops a pixel sample that arrives after the tool unmounts, rather than calling `onPick` on a torn-down consumer.

<!-- entry: fix -->
