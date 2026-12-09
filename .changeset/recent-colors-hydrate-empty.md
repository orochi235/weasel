---
'@weasel-js/ui': patch
---

`useRecentColors` hydrates server-rendered markup with an empty list and shows the saved colors right after, so a page rendered on a server no longer mismatches on hydration.

<!-- entry: fix -->
