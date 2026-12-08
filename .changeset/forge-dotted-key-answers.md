---
'@weasel-js/forge': patch
---

A story control whose key holds a dot, such as a CSF arg named `data.id`, fails with an error naming the key, as labkit refuses a config key no control could reach the value of, rather than taking the answers of the nested control its name reads like.

<!-- entry: fix -->
