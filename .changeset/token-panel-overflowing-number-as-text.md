---
'@weasel-js/ui': patch
---

`TokenPanel` edits a numeric token too large for a number, such as `1e309`, as its text rather than as infinity.

<!-- entry: fix -->
