---
'@weasel-js/editing': minor
---

Shapes dragged together with their connectors drop into a container, and the connectors stay in their parent.

One connector in the selection used to make a diagram container refuse the whole drag. Any mark that derives its path
and not its pose now stays where it is in the tree on a drop, and `canDropInto` is asked about the other nodes alone.

<!-- entry: fix behavior -->
