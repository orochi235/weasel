---
'@weasel-js/ui': patch
---

`GradientEditor` edits a gradient with a stop color only CSS can read (`var()`, `currentColor`, `lab()`) instead of throwing while it renders

The track draws such a stop black, as the color field shows it, and a stop added beside it takes its nearest stop's color as written.

<!-- entry: fix -->
