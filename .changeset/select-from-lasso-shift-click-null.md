---
'@weasel-js/editing': patch
---

`selectFromLasso` answers `null` for a Shift-click, so the lasso reports it as not committed, as it does without the behavior.

<!-- entry: fix -->
