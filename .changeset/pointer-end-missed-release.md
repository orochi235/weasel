---
'@weasel-js/gestures': patch
---

`onPointerEnd` ends a press whose release its document missed, as when the pointer comes up in another window.

It ends on a buttonless move of that pointer, a new press of it, or the window losing focus, where `end` is called with no event.

<!-- entry: fix -->
