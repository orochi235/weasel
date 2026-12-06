---
'@weasel-js/text': patch
---

`runsToMarkdown` writes styling that only several multi-flag markers together spell.

With `*` toggling bold and italic and `~` underline and strikethrough, a run with all four is written `*~x*~`.

<!-- entry: fix -->
