---
'@weasel-js/text-dom': patch
---

Pasted `<s>`, `<del>`, or `<u>` text set `text-decoration: none` pastes without the line its tag would draw; an ancestor's line still carries through.

<!-- entry: fix -->
