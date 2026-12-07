---
'@weasel-js/ui': patch
---

`createDomMeasureEnv` accepts an element in a document with no window, such as one `document.implementation.createHTMLDocument` made, reading no tokens or family there.

<!-- entry: fix -->
