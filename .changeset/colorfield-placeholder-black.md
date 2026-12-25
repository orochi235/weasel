---
'@weasel-js/ui': major
---

A `ColorField` with no `value`, or one it cannot read, treats its black as a stand-in: the opacity is locked until a color is picked, a pick of black commits, and a cancel gives the original color back

An omitted `value` now reads as `unset`. A `var(…)` or `lab(…)` value is held as given, and `onInput` gets that string back on a canceled pick.

<!-- entry: fix behavior -->
