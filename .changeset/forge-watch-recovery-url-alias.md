---
'@weasel-js/forge': patch
---

`watchRecovery()` serves an unreported edit to a module the page asks for by another URL than its own, such as an entry script written `/entry` for `entry.ts`.

<!-- entry: fix -->
