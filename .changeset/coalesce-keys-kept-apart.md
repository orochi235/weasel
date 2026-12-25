---
'@weasel-js/core': patch
---

Edits of two registered op kinds never merge into one undo entry because their kind and coalesce key happen to spell the same string

<!-- entry: fix -->
