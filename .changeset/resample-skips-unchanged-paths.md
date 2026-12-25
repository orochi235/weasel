---
'@weasel-js/path-tools': patch
---

Resample leaves a path it would not change alone, so a polygon or star keeps its shape controls

A selection where no path would change disables the action; in a mixed selection only the paths that change are edited.

<!-- entry: fix -->
