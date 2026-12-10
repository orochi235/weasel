---
'@weasel-js/d3': patch
---

A d3 transition interrupted from inside its own delay callback no longer leaves a timer holding it until the delay would have ended.

<!-- entry: fix -->
