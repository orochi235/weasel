---
'@weasel-js/diagram-formats': patch
---

Reading a Mermaid block diagram refuses, naming the line, a line whose blocks and links do not take turns, such as `a --> --> b c` or `a b -->`, rather than reading it as a chain.

<!-- entry: fix -->
