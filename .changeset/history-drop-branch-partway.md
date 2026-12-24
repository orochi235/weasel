---
'@weasel-js/history': minor
---

`History.dropBranch` takes any entry of a kept branch, evicting it and those after it

A branch's own id is its first entry's, so `dropBranch(branch.id)` still evicts the whole branch.

<!-- entry: api -->
