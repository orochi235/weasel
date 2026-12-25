---
'@weasel-js/quantity': patch
---

Home and End leave a value where it is when its bound is written as `±Infinity`, as they do for an absent one, unless that end is endless.

<!-- entry: fix -->
