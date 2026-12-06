---
'@weasel-js/react': patch
---

A `useVisibleRaf` loop held for an out-of-view target inside a shadow root resumes when that element is removed, though its shadow host stays in the document.

<!-- entry: fix -->
