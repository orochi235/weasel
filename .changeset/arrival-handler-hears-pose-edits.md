---
"@weasel-js/core": patch
---

An arrival handler hears a resized container and a posed child's parent, layout or not

A bare `setPose` it settles is one undo step, and a handler that returns `null` now refuses these pose edits as well.

<!-- entry: fix behavior -->
