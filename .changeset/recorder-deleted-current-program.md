---
"@weasel-js/renderer": patch
---

In the WebGL test recorder a deleted program stays current until `useProgram` replaces it, and every lookup on it answers as WebGL does: `-1` for an attribute, `null` for a uniform.

<!-- entry: rank=-5 fix -->
