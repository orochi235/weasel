---
'@weasel-js/ui': patch
---

`FillStrokeSwatch`: a press in the stroke chip's hole reaches the fill chip showing through it; a pointer press that focuses a chip reports the target change once, not on both its focus and its click; and read-only chips, which still pick the target, are no longer marked `aria-disabled` and drawn dimmed.

<!-- entry: fix -->
