---
'@weasel-js/editor': patch
---

Saves of one document through `writeSession` and `useAutosave` run one at a time, in the order they were called, so the stored document and its undo stacks always come from the same save, and a failed save never puts an older document back over a later one.

<!-- entry: fix -->
