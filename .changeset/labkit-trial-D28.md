---
"@weasel-js/labkit": patch
---

Settings writes during layout reach the mounted instrument history, and inline history sources can update without remounting it.

A `MountTrialHistory` function takes an optional `defer`, which hands the trial's re-render over to run later.

<!-- entry: rank=10 fix -->
