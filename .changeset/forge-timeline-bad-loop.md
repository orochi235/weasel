---
'@weasel-js/forge': patch
---

A story timeline whose `loop` is neither a boolean nor a positive pass count loops without end, as one with no `loop` does, rather than building a clock that never ends and throws on a seek.

<!-- entry: fix -->
