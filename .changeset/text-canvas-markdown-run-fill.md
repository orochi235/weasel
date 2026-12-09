---
'@weasel-js/text': patch
---

`createMarkdownRenderer` paints each run, and its underline, strikethrough, and overline, in the run's own `fill` when no all-runs `color` is set, and fills nothing for a run whose `fill` is `null`.

<!-- entry: fix -->
