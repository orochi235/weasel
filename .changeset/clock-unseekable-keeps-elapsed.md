---
'@weasel-js/clock': patch
---

A clock declared `seekable: false` keeps its `elapsed` through `declare`, `override`, and `duration` or `loop` writes.

Its mix is never seeked by them; only a run that now ends before `elapsed` moves it back, to that end.

<!-- entry: fix behavior -->
