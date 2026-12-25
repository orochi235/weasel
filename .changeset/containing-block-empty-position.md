---
'@weasel-js/react': patch
---

`isContainingBlock` reads an empty computed `position`, as jsdom reports for an unstyled element, as `static`, so such an element holds no absolute box.

<!-- entry: fix -->
