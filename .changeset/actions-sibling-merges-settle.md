---
'@weasel-js/core': patch
---

Two canvases sharing one actions registry whose `actions` props both merge onto the same id settle with one merge laid over the other, instead of re-applying their merges without end.

<!-- entry: fix -->
