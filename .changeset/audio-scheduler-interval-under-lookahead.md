---
'@weasel-js/audio': patch
---

`createAudioEngine` and `createScheduler` throw a `RangeError` on a tick interval that is not shorter than the lookahead, which would play every booked event late.

A `lookahead` of 0, or one at or under the default 25 ms `tickInterval`, now throws; give a lookahead longer than the interval.

<!-- entry: fix behavior -->
