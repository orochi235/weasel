---
'@weasel-js/clock': patch
---

A clock declared `seekable: false` keeps its `elapsed` through `declare`, `override`, and a `duration` or `loop` write, so its mix is never seeked by them.

Only a run that now ends before `elapsed` moves it back, to that end.

<!-- entry: fix behavior -->
