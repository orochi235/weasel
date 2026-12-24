---
"@weasel-js/text": patch
---

`outlineReach` returns a new box on every call, so changing one leaves later measurements alone.

<!-- entry: fix -->
