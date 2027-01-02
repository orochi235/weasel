---
"@weasel-js/core": patch
"@weasel-js/editing": patch
---

Selection handles hidden by the overlay cannot start a drag.

Outline-only overlays keep the rotate ring. Suppression applies to the handle target, which is the union ID when several nodes are selected.

<!-- entry: rank=0 fix api -->
