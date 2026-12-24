---
'@weasel-js/theme': patch
'@weasel-js/hud': patch
---

`expandVars` reads `var()` in any letter case, as CSS does.

Text inside a quoted string, and a longer function name ending in `var`, are left alone.

<!-- entry: fix -->
