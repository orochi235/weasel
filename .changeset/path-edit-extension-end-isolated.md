---
'@weasel-js/path-tools': patch
---

When a path-edit extension's drag `end` throws, the extensions after it are still told the drag ended, and the first error is rethrown once all have been.

<!-- entry: fix -->
