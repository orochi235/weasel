---
"@weasel-js/react": patch
---

`useElementTracking` calls `reconcile` once per commit, with `true` when the element or the roots it is in changed.

<!-- entry: fix -->
