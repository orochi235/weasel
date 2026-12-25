---
'@weasel-js/ui': patch
---

`GradientEditor`'s position field compares what is typed with the text it showed, so leaving it untouched is never an edit and a typed neighbor of the value is never dropped

<!-- entry: fix -->
