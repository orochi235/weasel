---
"@weasel-js/guides": patch
---

A refused batch insert into a long sequence layout stops after its budget of 4096 placement tries, and a single refused insert is not tried twice.

<!-- entry: fix perf -->
