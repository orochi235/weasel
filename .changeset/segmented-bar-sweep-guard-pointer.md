---
'@weasel-js/ui': patch
---

After a `SegmentedBar` sweep loses its pointer, the bar takes the next click as a press.

A sweep canceled with Escape still ignores the click its own release makes, even when another pointer presses first.

<!-- entry: fix -->
