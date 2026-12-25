---
"@weasel-js/gestures": patch
---

`describeRoute` says where an optional modifier is really optional when `mod` names the same key: `+mod ?ctrl` reads "Ctrl optional on macOS", not "Ctrl optional".

<!-- entry: fix -->
