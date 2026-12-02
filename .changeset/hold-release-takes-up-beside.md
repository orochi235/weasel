---
'@weasel-js/animator': patch
---

Releasing the last hold on a target whose setter throws as it commits still commits what a stopped animation left waiting beside the hold, so a later animation on the target no longer jumps by it.

<!-- entry: fix -->
