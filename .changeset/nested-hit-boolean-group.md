---
"@weasel-js/core": patch
---

`createNestedHitTester` picks a boolean group by the shape it paints

A click in its cutout reaches what is behind it, and the inputs it paints in place of are never picked.

<!-- entry: fix -->
