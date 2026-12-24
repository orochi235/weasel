---
'@weasel-js/routing': major
'@weasel-js/core': major
'@weasel-js/editor': patch
---

An action or a command declares `variants` or a `settings` form, never both.

`Action`, `ActionPresentation`, `ActionOf`, `CommandOptions`, and the editor's `FileCommandOptions` are now type aliases, so an interface can't extend them; extend `ActionDispatch`, `ActionLabeling`, `ActionMembersOf`, or `CommandBaseOptions`. Spreading an action and giving it the other form needs the first one cleared:

```ts
const mine: Action = { ...base, variants, settings: undefined };
```

An entry in the `actions` prop that gives one form takes the place of the other on the action it overrides.

<!-- entry: breaking api -->
