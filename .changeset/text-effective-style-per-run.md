---
"@weasel-js/text": patch
---

`effectiveRangeStyle` and `rangeWeight`, given the runs, compare what each run renders: weights 300 and 400 read as not bold, a bold run beside a 700 one reads 700, and a uniform rendered size no longer reads mixed.

<!-- entry: fix -->
