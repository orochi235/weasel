---
'@weasel-js/devtools': patch
---

A devtools panel follows a canvas whose inspection publishes after the devtools contribution attaches.

It hears view changes from the start, and the scene history, the trace and the inspection's other changes once the inspection arrives.

<!-- entry: fix -->
