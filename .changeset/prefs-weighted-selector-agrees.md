---
'@weasel-js/prefs': patch
---

A read under `weights` splits prefs by the option each selector itself reads under those weights, and `weights: {}` reads what a plain read does.

This applies to a selector whose stored value is still split from before its `scopes` were removed.

<!-- entry: fix -->
