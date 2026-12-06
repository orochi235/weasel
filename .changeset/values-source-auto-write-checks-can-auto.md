---
'@weasel-js/prefs': patch
---

A values source ignores `AUTO` written at a leaf it cannot unpin there, as its `setAuto` already does, rather than unpinning it in the owner.

<!-- entry: fix -->
