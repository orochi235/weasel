---
'@weasel-js/history': patch
---

A journal's cancel that takes back only edits no entry held, such as what a failed push left behind, reports the ops it applied in the step's own `applied`.

<!-- entry: fix -->
