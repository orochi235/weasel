---
'@weasel-js/text-dom': patch
---

Without `setStyle` or `onChange`, turning off a style the node itself sets leaves the runs untouched.

That covers underline, strikethrough, overline and script: no draft goes out and no undo step is recorded.

<!-- entry: fix -->
