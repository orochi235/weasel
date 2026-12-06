---
'@weasel-js/labkit': patch
---

A `ControlPanel`'s `showIf`, `enableIf`, and `activeIf` read an auto setting's value in effect, the one its control and the instrument use, not the value pinned under it.

<!-- entry: fix -->
