---
'@weasel-js/theme': patch
---

`derive` reuses a ramp it generated recently instead of generating it again, which makes a repeat derive of an unchanged theme about 13 times faster

On weasel's own theme a derive at one selection fell from 6.9 ms to 0.52 ms on an M2 fleet node, nearly all of it the categorical palette search. A derive whose ramps did change costs what it did (14.0 ms before and after). The editor's semantic drawer derives the draft once for each rule it judges at each selection, and opens 11 to 13 times faster for it.

<!-- entry: perf -->
