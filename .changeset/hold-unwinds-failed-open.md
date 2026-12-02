---
'@weasel-js/animator': patch
---

A hold whose first read of its target throws, from the target's getter or setter, lets go of the target again, rather than freezing it under a hold nothing can release.

<!-- entry: fix -->
