---
'@weasel-js/text-dom': patch
---

Pasted `<s>`, `<del>`, or `<u>` text set `text-decoration: none` loses its tag's line; an ancestor's line still carries through.

<!-- entry: fix -->
