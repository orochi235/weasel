---
'@weasel-js/devtools': patch
---

A devtools panel follows a canvas whose inspection publishes after the canvas attaches: it hears view changes from the start, and the canvas's scene history, trace and other changes once the inspection arrives.

<!-- entry: fix -->
