---
'@weasel-js/icons': patch
---

An icon registry provider no longer keeps its first `icons` tables reachable after a new `icons` value replaces them.

<!-- entry: rank=-2 fix perf -->
