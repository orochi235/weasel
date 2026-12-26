---
'@weasel-js/audio': patch
---

Under the `'quietest'` steal policy, a steal already booked for a voice still to start moves to whichever voice is quietest when it starts: a `setGain`, a move, a listener move, a fade or a release made before then is taken into account.

<!-- entry: fix -->
