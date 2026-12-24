---
"@weasel-js/core": patch
---

`useKeyState`'s `preventDefault` leaves presses made with Ctrl, Alt or Meta to the browser. A keyup is prevented only when its press was.

<!-- entry: fix -->
