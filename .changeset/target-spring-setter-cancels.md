---
'@weasel-js/animator': patch
---

A spring or coast whose target's setter cancels it during `setTarget` stays canceled, rather than leaving a voice running that no handle can stop.

<!-- entry: fix -->
