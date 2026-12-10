---
'@weasel-js/replay': minor
---

A replayed pointer is primary only when the recorded one was: a second finger stays secondary after the first lifts, and a touch held beside the mouse no longer takes the mouse's primary status.

A recording keeps `isPrimary: false` on a press, release, or cancel whose pointer was not its type's primary one. A recording made before this infers it, per pointer type, from the presses held.

<!-- entry: fix api data -->
