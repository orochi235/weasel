---
'@weasel-js/animator': patch
---

A loop pass's `next` acts once and only while that pass is the latest, so a stale call no longer starts overlapping passes.

<!-- entry: fix -->
