---
'@weasel-js/routing': patch
---

`toolOptionsPrefs` throws for a shared enum option that two tools store differently (one with an `encoding`, the other without or with another), rather than letting the prefs store discard one tool's stored values.

<!-- entry: fix -->
