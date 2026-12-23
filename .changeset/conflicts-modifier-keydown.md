---
'@weasel-js/routing': patch
---

Route conflict checks read a modifier key's own keydown with its flag set, as the matcher does, so two bindings on Shift that one Ctrl+Shift press fires are reported

<!-- entry: fix -->
