---
'@weasel-js/diagram-formats': patch
---

Reading a Mermaid block diagram refuses a line whose blocks and links do not take turns. A line such as `a --> --> b c` or `a b -->` throws, naming the line.

<!-- entry: fix -->
