---
'@weasel-js/animator': patch
---

A spring or coast on a target with no `onTick`, landing after a `setTarget` or `setVelocity`, calls an `onDone` that throws once, rather than again at each later frame.

<!-- entry: fix -->
