---
'@weasel-js/labkit': patch
---

A trial history's restore, from `trialHistoryOf` or `<TrialSceneCanvas>`, has its saved edit stamps in place before it notifies subscribers, so one reading `undoStamp` then gets the restored step's stamp.

<!-- entry: fix -->
