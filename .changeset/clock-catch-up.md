---
'@weasel-js/clock': minor
---

`ClockSpec.catchUp` sets how a patch that steps catches a subject up over frames it was not read in.

With `'frames'`, a subject first read late shows what it would have shown read at every frame, as far back as the clock's `keep` reaches. The default is blits' own, `'exact'`, one step over the whole gap.

<!-- entry: api -->
