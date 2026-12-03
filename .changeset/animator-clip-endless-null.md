---
'@weasel-js/animator': minor
---

A clip can play for good: `duration: null` never ends it, and a nested track's window `[in, null]` never closes.

`null` is what JSON writes for `Infinity`, so `toClip` writes an endless timeline's duration and a window closing at `Infinity` as `null`, and `bindClip` reads them back as `Infinity`. A clip whose nested track loops for good needs this to keep looping past its other tracks' end.

<!-- entry: api -->
