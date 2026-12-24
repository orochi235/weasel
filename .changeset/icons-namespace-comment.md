---
"@weasel-js/icons-plugin": patch
---

An `icons.gen` module's namespace is read from the `scopedIcon()` call behind its exported `icon`, never from a comment or another call.

<!-- entry: fix -->
