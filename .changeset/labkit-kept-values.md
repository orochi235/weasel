---
"@weasel-js/labkit": minor
---

`useKeptValues` reaches what `usePersistedState` keeps from a callback that outlives its component, and never revives a closed trial's.

`update` does nothing and returns false where no value is kept, as once the trial is closed:

```ts
const kept = useKeptValues();
await save();
kept?.update<string[]>('drafts', (drafts) => drafts.filter((draft) => draft !== saved));
```

<!-- entry: api new -->
