---
'@weasel-js/clock': patch
---

`reset()` opens a clock whose `start` lies past its declared run where it first opened, even after the run was made longer or endless.

<!-- entry: fix -->
