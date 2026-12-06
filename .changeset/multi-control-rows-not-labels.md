---
'@weasel-js/ui': patch
---

A `PropertyField` drawn as several controls renders its row as a group rather than one `<label>` around them all.

That is a slider with its editable readout, a number field with steppers, and a color with an opacity track; each control is still named by the row's label, and `controlIsGroup` answers `true` for them.

<!-- entry: fix -->
