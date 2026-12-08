---
'@weasel-js/prefs': patch
---

A setting split by a selector that holds no option reads its shared value, even where the selector offers an option named `"undefined"`.

<!-- entry: fix -->
