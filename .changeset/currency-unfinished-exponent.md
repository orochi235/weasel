---
'@weasel-js/quantity': patch
---

A currency field reads an unfinished exponent such as `$1e-` as unreadable, and takes a minus sign only from before the amount.

<!-- entry: fix -->
