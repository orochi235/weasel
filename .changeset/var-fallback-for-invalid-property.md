---
'@weasel-js/theme': patch
---

`expandVars` uses a `var()` fallback when the property it names is present but invalid, such as one naming a missing token.

<!-- entry: fix visual -->
