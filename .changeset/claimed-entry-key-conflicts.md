---
'@weasel-js/routing': patch
---

Route conflict checks skip the key, multi-touch, drop, and paste bindings of an entry live only through `claimed`

Input that hits no affordance never reaches such an entry.

<!-- entry: fix -->
