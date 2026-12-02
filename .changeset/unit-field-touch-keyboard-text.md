---
'@weasel-js/ui': patch
---

A `UnitField` asks a touch device for a full keyboard wherever a decimal keypad could not type what it reads: a negative number, a unit, an offset such as `+=5`, or infinity. A field that takes only plain non-negative numbers keeps the decimal keypad.

<!-- entry: fix -->
