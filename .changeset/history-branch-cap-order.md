---
'@weasel-js/history': patch
---

A push over `historyLimit` in a branching history drops the branches it leaves unreachable first, and evicts one still in reach only when the rest are over the limit.

<!-- entry: fix -->
