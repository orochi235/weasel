---
'@weasel-js/icons': patch
---

A variant dropped from an icon registry before its load began no longer runs its loader, so its module is never fetched.

<!-- entry: fix perf -->
