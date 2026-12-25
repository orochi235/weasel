---
"@weasel-js/ui": patch
---

`receipt` and `wood` badges grow their padding to keep the label inside the outline, as a composed base that dips into its box does.

A receipt's teeth reach in by a share of its width and a wood plank fills the middle 40% of its height, so their declared insets are now the least they pad by. Wood keeps its silhouette and pads taller instead.

<!-- entry: fix visual -->
