---
'@weasel-js/kernel3d': patch
---

`pathMotion3` accepts a class-instance `descriptor`: its inherited methods carry over, and they and its `forNode` run with the instance as `this`.

<!-- entry: fix -->
