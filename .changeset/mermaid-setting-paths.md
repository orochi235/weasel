---
'@weasel-js/diagram-formats': patch
---

Reading a Mermaid packet or gitGraph takes `bitsPerRow` or `mainBranchName` only from its own section of the configuration, and reads escaped quotes in a directive's value.

<!-- entry: fix -->
