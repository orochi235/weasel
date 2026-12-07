---
'@weasel-js/ui': patch
---

`AnimatedTransport` shows Play and stops redrawing for a timeline at a zero rate, or one whose loop was turned on after its last pass ended.

Played backward from the start of a later lap, it goes on into the lap behind rather than jumping to the lap's end.

<!-- entry: fix -->
