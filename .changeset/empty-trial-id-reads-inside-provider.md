---
'@weasel-js/labkit': patch
---

`useTrialId` and `useTrialState` read a trial whose id is the empty string, rather than throwing that their provider is missing.

<!-- entry: fix -->
