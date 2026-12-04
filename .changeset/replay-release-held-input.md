---
'@weasel-js/replay': patch
---

A replay that is stopped partway through a drag, or that ends before its recording released a press or key, cancels each pointer and releases each key it still holds, so the next real press starts a fresh gesture.

<!-- entry: fix -->
