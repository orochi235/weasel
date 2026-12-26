---
"@weasel-js/menu": major
---

An entry object shown in two submenus is redrawn per submenu: replacing it in one leaves it writable in the other

Each replacement gets what was held in a row of its own. `onCarry` maps an entry still shown anywhere to itself, and one redrawn as different rows to the one in the open submenus, or to none when that is not exactly one.

<!-- entry: fix -->
