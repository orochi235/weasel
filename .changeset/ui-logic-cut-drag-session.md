---
'@weasel-js/ui-logic': minor
---

The cut drag session and cut keys `ItemList` runs on are exported for any target to use.

`startCutDrag`, `canDragCut`, `cutWall`, and `sameCuts` run one drag of a cut against a list read afresh at each step; `cutKeysFor` and `NO_CUT_KEYS` give each cut a key that stays with it across moves, insertions, and removals.

<!-- entry: api -->
