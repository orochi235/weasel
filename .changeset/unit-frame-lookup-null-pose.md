---
"@weasel-js/core": patch
---

`createUnitFrameLookup` skips a unit-declaring node that has no pose yet and still finds the placed ones.

<!-- entry: fix -->
