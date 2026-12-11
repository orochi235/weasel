---
'@weasel-js/rig': patch
'@weasel-js/core': patch
---

The bone and weight tools, and `useRigNode`'s `painting`, accept a `RigEditState` whose methods read `this`, such as an instance of a class implementing it.

<!-- entry: fix -->
