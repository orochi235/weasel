---
'@weasel-js/core': minor
---

`reportCommandLosses` is exported, so a caller that plans a render itself can report what that plan's commands will draw without.

```ts
const plan = planPixelRender(args);
reportCommandLosses(plan.commands, [], report);
```

<!-- entry: api -->
