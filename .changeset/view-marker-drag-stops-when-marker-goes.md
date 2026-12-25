---
'@weasel-js/core': minor
'@weasel-js/minimap': patch
---

A view marker's drag stops writing once its marker is removed or made non-interactive partway through, on a surface and in a detached minimap.

`grabViewMarker` takes an optional fifth argument, a reader of the marker's current props by id (`null` once it is gone); given, each move writes through what it answers.

<!-- entry: fix api -->
