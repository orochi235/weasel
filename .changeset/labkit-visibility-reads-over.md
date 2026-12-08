---
'@weasel-js/labkit': patch
---

`isRowVisible`, `isRowEnabled` and `conditionedLeaf` read the schema a config was drawn over from the resolved config when no `over` is passed, so they agree with `ControlPanel`.

<!-- entry: fix -->
