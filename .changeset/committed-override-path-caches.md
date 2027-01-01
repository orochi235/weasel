---
"@weasel-js/core": patch
"@weasel-js/geom": patch
---

Committing an in-place path override refreshes its transformed geometry and rounded corners.

Call `invalidatePathCorners(path)` when editing a geometry path in place outside scene overrides.

<!-- entry: api fix visual -->
