---
"@weasel-js/core": patch
---

A layout's `contentExtent` gets its container and children in the same place `childPoses` does.

A custom strategy that reported its extent relative to the container's own corner should add `container.bounds.x` and `container.bounds.y`.

<!-- entry: fix -->
