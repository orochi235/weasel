---
'@weasel-js/react': patch
---

`isVisible()` on a `useVisibleRaf` handle is false while a Suspense boundary hides the component, and after it unmounts.

<!-- entry: fix -->
