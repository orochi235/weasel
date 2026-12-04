---
'@weasel-js/animator': patch
---

A stagger canceled while its first items start, as by an item taking the stagger's own `cancelKey`, no longer calls its factory for the items after.

<!-- entry: fix -->
