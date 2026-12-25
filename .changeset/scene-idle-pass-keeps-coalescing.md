---
"@weasel-js/core": patch
---

Bare scene edits and registered ops still coalesce under `coalesceWindowMs` while an edit pass is installed, as they do without one.

<!-- entry: fix -->
