---
'@weasel-js/diagram': minor
---

`containerParents(containers, nodeIds, onRefused?)` answers which region each node and region of a diagram's containers sits directly inside, by the rule `diagramScene` draws.

It never throws; `onRefused` hears of a member another region claimed first and of a claim that would nest a container inside itself.

<!-- entry: api -->
