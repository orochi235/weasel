---
'@weasel-js/routing': patch
---

An actions registry treats a hold that holds itself through other holds as absent, with a dev warning, so every other action still lists and runs.

<!-- entry: fix -->
