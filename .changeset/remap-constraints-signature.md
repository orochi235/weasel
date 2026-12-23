---
"@weasel-js/geom": major
---

`remapConstraints` takes the paths before and after an edit, and the edit's origins

It reads from them which way each segment runs, so a constraint stays on its own curve through a reversal or a cut.

```ts
const { path: after, origins } = editAnchorSetTracked(before, edit)!;
// before
remapConstraints(constraints, anchorsBefore(before, after, origins), after);
// after
remapConstraints(constraints, before, after, origins);
```

<!-- entry: breaking api -->
