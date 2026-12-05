---
'@weasel-js/quantity': patch
---

`parseUnitExpr` and `resolveUnitExpr` read a fraction written straight onto its unit as one measure: `3/4in` is 0.75 in, and `5 1/2in` a mixed number. With spaces, `3 / 4in` still divides. A comma between digits (`1,5cm`) now throws an error saying to write the decimal point as `.`, in place of "unknown unit ','".

<!-- entry: fix -->
