---
'@weasel-js/labkit': major
---

`reportAuto` belongs to the auto stretch it was rendered in: a report made while the path is pinned, or arriving late from an earlier stretch, is dropped, and an effect listing `reportAuto` reports afresh after a pin and unpin.

`reportAuto` is now a new function whenever a path goes auto or is pinned, where it used to be the same function every render. List it in an effect's dependencies, as the README's example does, and have async work report through the one it started with.

<!-- entry: breaking fix -->
