---
'@weasel-js/text': patch
---

`layoutCanvasRuns`, and so `createMarkdownRenderer`, warns once when it lays out right-to-left text with no bidi engine registered, as `layoutRuns` does.

<!-- entry: fix -->
