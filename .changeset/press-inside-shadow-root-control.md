---
'@weasel-js/gestures': minor
'@weasel-js/routing': minor
'@weasel-js/core': minor
'@weasel-js/ui': patch
'@weasel-js/prefs-editor': patch
---

A press on a control inside an open shadow root is left to the control, not taken by the row or canvas around it.

The canvas, tree and list rows, reorder lists, floating panels and the pref schema preview read the press through `pressedElementOf(e)`, since `e.target` names the shadow host, and `isInControlWithin` walks across open shadow roots.

<!-- entry: rank=-5 fix -->
