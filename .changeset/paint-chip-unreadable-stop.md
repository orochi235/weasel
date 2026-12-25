---
"@weasel-js/paint": patch
---

`paintChipColor` answers `undefined` for a gradient with a stop color it cannot read, such as `var(--accent)`, rather than throwing.

<!-- entry: fix -->
