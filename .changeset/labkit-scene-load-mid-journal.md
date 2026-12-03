---
'@weasel-js/labkit': patch
---

A Reset or another tab's write that arrives mid-gesture on a `useTrialScene` scene waits for the gesture to finish, then loads, where it used to throw.

<!-- entry: fix -->
