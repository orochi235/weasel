---
'@weasel-js/core': patch
---

A polygon path animated or moved far from where it started keeps its precision: `pathPoseDescriptor`'s `lerp` and axes measure the result from an origin near its new coordinates, so its vertices no longer snap mid-flight.

<!-- entry: fix visual -->
