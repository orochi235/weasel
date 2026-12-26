---
'@weasel-js/replay': patch
---

A replay holds live input off its canvas while it plays, so a press, a wheel or a key made meanwhile no longer changes the document under it

Pointer, wheel, menu, drop and pinch events aimed at the canvas, pastes, and keys the dispatcher would take are stopped from before `beforeFirstEvent` until the replay's last release; a key a focused control, menu or field owns, and input elsewhere on the page, still go through, so a Stop button works. A gesture held live as the replay starts is ended first.

<!-- entry: fix behavior -->
