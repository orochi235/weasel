---
'@weasel-js/ui': patch
---

`CurveField`'s Reset button writes `defaults` exactly as given, so it restores the same curve as any other reset of the setting, even where the default sits off the step grid.

<!-- entry: fix -->
