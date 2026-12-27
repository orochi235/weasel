---
'@weasel-js/labkit': patch
---

A snapshot loaded or a trial reset through the lab's store moves the trial's clock, as the lab's own commands do.

A Reset opens the clock where the reset config says, and a loaded position is kept for a config that declares no clock until later.

<!-- entry: fix -->
