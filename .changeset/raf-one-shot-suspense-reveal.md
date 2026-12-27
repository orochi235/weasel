---
'@weasel-js/react': patch
---

A one-shot `useElapsedRaf` leaves out time a Suspense boundary hid it between requests, and `useVisibleRaf` calls `onResume` on that reveal.

<!-- entry: fix -->
