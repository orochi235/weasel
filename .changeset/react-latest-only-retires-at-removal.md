---
'@weasel-js/react': patch
---

A `useLatestOnly` ticket stops passing in the commit that removes its component, so a sibling's layout effect in that commit no longer sees it as current.

<!-- entry: fix -->
