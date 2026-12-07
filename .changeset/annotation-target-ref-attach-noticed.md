---
'@weasel-js/labkit': patch
---

An annotation target whose element the instrument mounts later, from its own state or a Suspense reveal, takes marks as soon as it mounts. Declare such a target from the first render with its ref still empty, as `AnnotationsCapability.targets` now says.

<!-- entry: fix -->
