---
"@weasel-js/labkit": patch
---

`sectionTree` no longer calls an `enableIf` function under a group its `showIf` hides, as the panel does not, so one reading config only that group's switch provides no longer throws while the rail is built.

<!-- entry: fix -->
