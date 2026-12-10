---
'@weasel-js/labkit': patch
---

A presented trial whose instrument declares its clock as a function waits for that clock to register before posting its state, as one declaring a spec does, so a host no longer sees `clock: false` first.

<!-- entry: fix -->
