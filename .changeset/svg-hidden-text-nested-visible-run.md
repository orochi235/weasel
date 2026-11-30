---
'@weasel-js/svg': patch
---

An imported text hidden by `visibility` keeps a run turned back on in a tspan nested inside another tspan, rather than being dropped whole.

<!-- entry: fix data -->
