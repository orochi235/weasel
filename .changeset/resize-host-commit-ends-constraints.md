---
'@weasel-js/editing': patch
---

A resize through `createResizeAction({ commit })` runs its constraints' `onEnd`, so one that shows a guide takes it down on release.

Each is told `answered: true` and what it returns is ignored. When one throws, `commit` is not called.

<!-- entry: fix -->
