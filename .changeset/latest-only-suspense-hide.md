---
"@weasel-js/react": patch
---

`useLatestOnly` keeps its ticket while a Suspense boundary or an `Activity` hides the component, so an answer that lands meanwhile is used.

<!-- entry: fix -->
