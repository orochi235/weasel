---
'@weasel-js/ui': patch
---

`InlineMarkdown` keeps a glob such as `src/*.ts` whole inside emphasis, so `*Check src/*.ts first*` emphasizes the whole phrase.

<!-- entry: fix -->
