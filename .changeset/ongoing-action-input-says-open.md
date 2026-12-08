---
'@weasel-js/routing': minor
---

`OngoingAction.input`, the handle `useOngoingAction` returns, says whether an edit is open after the call: `false` when no action is reachable or the action refused to open.

```ts
const edit = useOngoingAction('stroke.width');
if (edit.input({ width })) drawDraft(width);
```

<!-- entry: api -->
