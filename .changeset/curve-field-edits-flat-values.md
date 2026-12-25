---
'@weasel-js/ui': patch
---

`CurveField` snaps only the heights an edit changes, puts back the exact starting curve on a cancel, and reports nothing for an edit that ends where it began

A drag leaves untouched points where they were, a horizontal flip keeps every height, a canceled live drag restores the curve exactly, and a drag, flip, or reset that leaves the curve unchanged sends no `onChange`.

<!-- entry: fix -->
