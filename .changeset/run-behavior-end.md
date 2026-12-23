---
'@weasel-js/core': minor
---

`runBehaviorEnd(behaviors, ctx)` runs every behavior's `onEnd` for a gesture whose commit the host has claimed.

Each `onEnd` is told `answered: true`, and its return value is ignored.

<!-- entry: rank=-5 api -->
