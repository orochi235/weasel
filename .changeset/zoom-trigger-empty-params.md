---
"@weasel-js/core": patch
---

`viewport.zoom` triggered with params naming no kind zooms in one step, as a trigger with none does; a wheel or pinch sample with no kind, or an unknown kind, returns `'pass'`.

<!-- entry: fix -->
