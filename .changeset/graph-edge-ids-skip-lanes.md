---
'@weasel-js/diagram-formats': patch
---

Reading a Mermaid or DOT graph never gives a connector the id of a lane, so a state diagram whose transition runs from a concurrent state to one named like its region opens in a scene.

<!-- entry: fix -->
