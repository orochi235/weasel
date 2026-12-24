---
"@weasel-js/labkit": minor
---

`useKeptValues` reads and updates what `usePersistedState` keeps from a callback that outlives its component, without bringing back a closed trial's values.

`update` does nothing and returns false where no value is kept, as once the trial is closed:

```ts
const kept = useKeptValues();
await save();
kept?.update<string[]>('drafts', (drafts) => drafts.filter((draft) => draft !== saved));
```

<!-- entry: api new -->
