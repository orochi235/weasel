---
'@weasel-js/diagram-formats': patch
---

Reading Mermaid or DOT labels keeps literal comparisons such as `x < 10 and y > 5`, and drops a whole tag whose quoted attribute holds a `>`.

<!-- entry: fix -->
