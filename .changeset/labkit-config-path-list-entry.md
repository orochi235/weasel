---
'@weasel-js/labkit': patch
---

`withConfigValueAt`, `configValueAt`, and `hasConfigPath` address a list's entry by its index, as prefs does, so a write to `sizes.1` keeps `sizes` a list, including a lab's own `over` values.

<!-- entry: fix -->
