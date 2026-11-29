---
'@weasel-js/text-dom': patch
---

Text typed after arming a style at the caret (Cmd+B with nothing selected) is its own undo step, so Undo takes it back without the text typed before.

<!-- entry: fix -->
