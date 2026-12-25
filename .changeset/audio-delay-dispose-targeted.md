---
'@weasel-js/audio': patch
---

Removing a delay effect breaks only its own feedback loop, so an analyser or anything else connected to the exposed `delay` node stays connected.

<!-- entry: fix -->
