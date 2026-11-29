---
'@weasel-js/theme': patch
---

`Oswald Tabular` centers a comma or period in the gap a narrow digit leaves

`--wzl-font-numeric` now takes `,` and `.` from `Oswald Tabular`. After a `1`, `4` or `7`, which a tabular face centers in a `0`'s width, the mark is drawn left by half the space that digit leaves beside it, so `1,250` no longer reads as `1 ,250`. No width changes, so a column of figures stays aligned.

<!-- entry: visual -->
