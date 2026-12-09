---
'@weasel-js/editor': patch
---

`writeSession` and `useAutosave` no longer write over or remove a dependent entry, such as an undo stack, that `readStored` could not read until its copy aside has landed, as they already did for the document.

<!-- entry: fix -->
