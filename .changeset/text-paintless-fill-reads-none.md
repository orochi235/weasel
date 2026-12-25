---
"@weasel-js/text": patch
---

`styleAtRange` reads a fill or stroke that paints nothing, such as a fill record with no `paint`, as none whether a run sets it or inherits it, so it no longer reads as mixed beside `fill: null`.

<!-- entry: fix -->
