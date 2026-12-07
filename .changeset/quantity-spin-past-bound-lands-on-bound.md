---
'@weasel-js/quantity': patch
---

`spinKey` brings a value already past a bound back to that bound first: ArrowDown from 10.5 under a `max` of 10 gives 10, endless bound or not.

<!-- entry: fix -->
