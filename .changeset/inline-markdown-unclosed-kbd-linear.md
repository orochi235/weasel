---
'@weasel-js/ui': patch
---

`parseInline` and `InlineMarkdown` read a line of `<kbd>` tags that never close in time linear in its length.

<!-- entry: perf -->
