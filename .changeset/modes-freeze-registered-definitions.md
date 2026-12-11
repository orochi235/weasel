---
'@weasel-js/modes': patch
---

`createModeRegistry` freezes each mode definition it registers, so editing one in place throws rather than leaving the palette and the canvas disagreeing about which tools the mode allows. Register a changed copy instead.

<!-- entry: fix behavior -->
