---
'@weasel-js/animator': patch
---

`createElementTarget` takes a held `value` of `undefined` where its type admits one, and refuses only options that leave `value` out.

<!-- entry: fix -->
