---
'@weasel-js/audio': patch
---

A score keeps its own copy of each mood it is given, so editing that object afterward no longer changes the moods it reports or slips a NaN past its check.

<!-- entry: fix -->
