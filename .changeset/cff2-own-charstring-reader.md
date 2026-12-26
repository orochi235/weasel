---
"@weasel-js/font": patch
---

A CFF2 outline face draws each glyph at the same coordinates and scale its advances and kerning use, at its default and named instances alike.

Glyphs now draw in fonts with no outline variation store, in fonts whose units per em is not 1000, with `avar` 2 cross-axis adjustments and axes whose default ends their range, after a `vsindex`, and from a pre-parsed font whatever instance was selected on it.

<!-- entry: rank=3 fix visual -->
