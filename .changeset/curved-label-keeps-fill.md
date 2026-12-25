---
'@weasel-js/ui': patch
---

A curved label keeps the text fill its author gave it, and its straight glyphs stay hidden under an inline fill

The copy along the run is drawn in the label's own `-webkit-text-fill-color` where it set one, and the label's children keep their inherited fill.

<!-- entry: fix visual -->
