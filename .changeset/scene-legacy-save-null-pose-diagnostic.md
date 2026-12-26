---
"@weasel-js/core": patch
---

Loading a version 1 or 2 save whose nested poses the default composition cannot read, a `null` pose included, now throws the error saying to pass the composition rather than a `TypeError`.

<!-- entry: fix -->
