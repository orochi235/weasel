---
'@weasel-js/ui': patch
---

A `UnitField` never steps from or commits an input method's unfinished text

The wheel and steppers take no step during a composition, and a field removed or settled mid-composition settles the text typed before it began.

<!-- entry: fix -->
