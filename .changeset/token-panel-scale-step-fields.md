---
'@weasel-js/ui': minor
---

`TokenPanel` draws a size scale's steps as typed fields under its slider, each with a reset while it is overridden.

A typed step is reported through `onChange` as that token's new value, so it never refits a generated scale's factors as a dragged thumb can.

<!-- entry: new -->
