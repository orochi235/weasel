---
'@weasel-js/ui': patch
---

`InlineMarkdown` reads `**bold *em***` as strong text ending in emphasis, with no stray asterisk; `~~` closes the same way.

<!-- entry: fix -->
