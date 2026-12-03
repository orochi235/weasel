---
'@weasel-js/animator': patch
---

`animator.hold` throws to its caller when its `weight` function throws as the hold starts, as it does for a throwing `value`, and starts no hold.

<!-- entry: fix -->
