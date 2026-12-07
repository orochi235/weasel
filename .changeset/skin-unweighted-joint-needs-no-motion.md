---
'@weasel-js/animator': patch
---

`skinPath` needs no motion for a joint whose weights are empty or all zero, such as one since removed, and leaves its points alone.

<!-- entry: fix -->
