---
"@weasel-js/core": minor
---

`setStrokeWidth`, `setVertexColor`, `setFillOpacity`, and `setStrokeOpacity` take a typed `ids` param, as `setFill` and `setStroke` do.

Each already edited the nodes `ids` names in place of the selection; their param types now say so, so `actions.begin('setStrokeWidth', { width: 4, ids: ['a'] })` typechecks without a cast.

<!-- entry: api -->
