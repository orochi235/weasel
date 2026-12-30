---
'@weasel-js/prefs': minor
'@weasel-js/ui': minor
---

`PrefsForm` edits one scope of its prefs, and shows which values follow another and which differ.

```tsx
const { form } = usePrefsState(store, { scope: { selector: 'repo', option } });
<PrefsForm {...form} onScopeChange={setOption} />
```

A following row names where its value comes from, its own can be put back, and the shared one lists the options that differ.

<!-- entry: rank=70 new api -->
