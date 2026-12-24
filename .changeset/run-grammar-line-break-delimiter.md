---
'@weasel-js/text': patch
---

`markdownToRuns` and `runsToMarkdown` throw for a run grammar whose delimiter is a line break, which the format keeps as text.

<!-- entry: fix -->
