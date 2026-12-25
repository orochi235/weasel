---
'@weasel-js/gestures': patch
---

A press that a sink or observer callback resets, or cancels and presses again under the same id, no longer arms, fires, or claims anything afterward.

The long-press timer, `takeHold`, the contextmenu fallback, a second finger's multitouch claim, and a drag's opening
move each act only while the press they started from is still the one held.

<!-- entry: fix -->
