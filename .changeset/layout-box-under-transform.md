---
'@weasel-js/gestures': patch
'@weasel-js/routing': patch
---

`layoutBoxOf` and `useElementSize` report a transformed element's layout size exactly, fractional pixels included, and keep it while a transform scales the element to zero.

<!-- entry: fix -->
