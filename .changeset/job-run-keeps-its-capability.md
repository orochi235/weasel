---
'@weasel-js/labkit': patch
---

A job's run folds its items with the `onItem` of the capability it started with, even after the instrument hands `useJob` a new capability mid-run.

<!-- entry: fix -->
