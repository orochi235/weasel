---
'@weasel-js/registry': patch
---

`matchQuery` skips an empty slot in an entry's `tags` rather than throwing, and goes on to the tags after it.

<!-- entry: fix -->
