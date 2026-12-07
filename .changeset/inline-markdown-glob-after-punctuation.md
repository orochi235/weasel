---
'@weasel-js/ui': patch
---

`InlineMarkdown` leaves a glob written after punctuation, such as `*.ts;*.js`, as written instead of reading part of it as emphasis.

<!-- entry: fix -->
