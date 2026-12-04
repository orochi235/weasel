---
'@weasel-js/animator': patch
---

A tween whose `onDone` starts another tween under its `cancelKey`, or calls `cancelAll`, no longer has its `onCancel` called after its `onDone`.

<!-- entry: rank=-5 fix -->
