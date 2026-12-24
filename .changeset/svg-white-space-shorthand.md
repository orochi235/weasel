---
"@weasel-js/svg": patch
---

Imported SVG text reads `white-space` as a pair of keywords, so `preserve nowrap` keeps its spaces, and reads `preserve-spaces`.

`preserve-spaces` also keeps line breaks and tabs, where CSS turns them to spaces; the import warns of it.

<!-- entry: fix -->
