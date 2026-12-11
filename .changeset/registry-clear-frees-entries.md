---
'@weasel-js/registry': patch
---

A reflectable store or extension registry no longer keeps cleared or released values reachable through its last `entries()` snapshot.

<!-- entry: fix perf -->
