---
'@weasel-js/routing': patch
---

Clearing a clearable tool option in the last-operation panel clears it in the tool's option values, so the next run uses it unset, and a clearable option declared with no `default` reaches its actions.

<!-- entry: fix -->
