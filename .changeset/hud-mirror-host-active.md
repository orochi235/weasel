---
'@weasel-js/hud': patch
---

A HUD that loses focus gives its canvas back the last `aria-activedescendant` your code set, including one set while the HUD had focus.

<!-- entry: fix -->
