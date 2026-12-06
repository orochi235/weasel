---
'@weasel-js/text': patch
---

`markdownToRuns` reads an unmatched marker before a balanced pair as text and keeps the pair's styling, as in `*intro ***bold italic***`.

<!-- entry: fix -->
