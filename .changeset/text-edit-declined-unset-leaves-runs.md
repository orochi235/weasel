---
'@weasel-js/text-dom': patch
---

Without `setStyle` or `onChange`, turning off an underline, strikethrough, overline or script the node itself sets leaves the runs as they were, with no draft and no undo step, rather than stripping the runs' own copy of it.

<!-- entry: fix -->
