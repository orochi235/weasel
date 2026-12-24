---
"@weasel-js/diagram": patch
---

Effect charts call `onProblems` before surfacing drawing errors, giving callers a chance to recover by changing the pipeline or look.

<!-- entry: rank=30 fix -->
