---
'@weasel-js/animator': patch
---

A stagger whose factory returns a handle that has already ended counts that item done once, drops it, and still starts and runs its other items, played backward too.

<!-- entry: fix -->
