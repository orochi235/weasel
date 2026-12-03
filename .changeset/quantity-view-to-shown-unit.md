---
'@weasel-js/quantity': patch
---

`QuantityView.to` converts from the unit the value is shown in: a `unit` display's own unit, else its tag's. `qty(3, unit('ft')).to('mm', sys)` is 914.4, where it read 3 as base units.

<!-- entry: fix -->
