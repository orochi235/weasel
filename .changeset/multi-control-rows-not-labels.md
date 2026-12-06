---
'@weasel-js/ui': patch
---

A `PropertyField` drawn as several controls (a slider with its editable readout, a number field with steppers, a color with an opacity track) renders its row as a group rather than a `<label>` holding them all, each control still named by the row's label; `controlIsGroup` answers `true` for them.

<!-- entry: fix -->
