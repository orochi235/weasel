---
"@weasel-js/core": patch
---

`createNestedHitTester` picks a boolean group by the shape it paints, so a click in its cutout reaches what is behind it, and never picks the inputs it paints in place of.

<!-- entry: fix -->
