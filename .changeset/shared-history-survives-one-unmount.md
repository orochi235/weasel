---
'@weasel-js/labkit': patch
---

When two views hand a trial the same history with `useTrialHistory`, one unmounting leaves the trial's Undo and Redo stepping it for the other.

<!-- entry: fix -->
