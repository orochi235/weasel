---
'@weasel-js/routing': patch
---

`captureGesture` and `captureKey` record a character typed with AltGr, such as `@` on a German layout, without the Ctrl and Alt AltGr reports, so the binding matches inside an open keymap.

<!-- entry: rank=0 fix -->
