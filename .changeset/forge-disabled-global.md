---
'@weasel-js/forge': patch
---

`defineShellConfig` throws on a global whose options are all disabled, unless it `follows` the app. Leave the global out while none of its options can be chosen.

<!-- entry: fix -->
