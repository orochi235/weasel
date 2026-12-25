---
'@weasel-js/labkit': patch
---

The Settings panel shows the auto value an instrument runs with, where its resolver could otherwise read the lab's values of the schema the config is drawn over.

A `.auto(fn)` resolver reads the trial's own config wherever it runs: the panel, a pinned row's seed and Copy settings no longer show it values of an `over` schema that the instrument never sees.

<!-- entry: fix -->
