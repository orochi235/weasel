---
'@weasel-js/react': patch
---

`useNotified` re-renders on every change from a source that calls its newest listener first, where the first change could go unrendered.

<!-- entry: fix -->
