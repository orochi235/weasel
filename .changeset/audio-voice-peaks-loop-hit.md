---
"@weasel-js/audio": patch
---

`patternVoicePeaks` throws a `RangeError` on a `loop: true` hit with no `hitMs` answer, rather than counting it as one step long.

A looping hit rings until something stops it, so give `hitMs` the time until you stop it, with `cancelKey` say; a finite `hitMs` still wins.

<!-- entry: fix -->
