---
'@weasel-js/react': patch
---

A tracked element whose ancestor leaves the document, or comes back into it, is reported as moved, so `useVisibleRaf` and the other element trackers re-read where it is.

<!-- entry: fix -->
