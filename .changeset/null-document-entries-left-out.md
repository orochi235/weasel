---
'@weasel-js/labkit': patch
---

A stored lab whose trials or snapshots list holds `null` or another entry with no id opens its readable trials and snapshots, leaving that entry out with a warning.

<!-- entry: fix -->
