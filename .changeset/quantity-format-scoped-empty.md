---
'@weasel-js/quantity': patch
---

`formatScoped` on an empty scope list throws a message saying so, as `scaleBar` does, rather than a `TypeError`.

<!-- entry: fix -->
