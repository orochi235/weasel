---
'@weasel-js/diagram-formats': patch
---

Reading a Mermaid C4 diagram drops, with a warning, a `BiRel` or `RelIndex` given a way, such as `BiRel_U` or `BiRel_Back`, which Mermaid has no form of, rather than reading `BiRel_Back` as a one-way relationship.

<!-- entry: fix -->
