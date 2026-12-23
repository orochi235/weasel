---
"@weasel-js/react": patch
---

`useVisibleRaf` and `useElapsed` go on running after a Suspense boundary hides and shows their component, leaving out the hidden time.

<!-- entry: fix -->
