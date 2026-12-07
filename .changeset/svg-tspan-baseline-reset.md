---
'@weasel-js/svg': patch
---

`parseSvg` sets a nested `<tspan baseline-shift="baseline">` (or `0`) back on the baseline, where it kept an outer tspan's superscript or shift.

<!-- entry: fix visual -->
