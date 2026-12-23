---
'@weasel-js/gestures': patch
---

`onPointerEnd` also ends a press whose release its document missed: on a buttonless move of that pointer, a new press of it, or the window losing focus, where `end` gets no event.

<!-- entry: fix api -->
