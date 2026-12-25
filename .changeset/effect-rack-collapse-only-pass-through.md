---
"@weasel-js/diagram": patch
---

The rack look draws a decision as an arc over what it skips only when the decision passes its input on unchanged, and keeps its symbol otherwise.

Both exits must leave from different outputs, be data wires carrying the type that came in, and the skip must land on an input of that type. The arc's inlet takes the type of the input it lands on.

<!-- entry: fix visual -->
