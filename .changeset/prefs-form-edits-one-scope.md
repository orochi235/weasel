---
'@weasel-js/prefs': minor
'@weasel-js/ui': minor
---

`PrefsForm` edits one scope of its prefs, and shows which values are set there and where the others come from.

```tsx
const { form } = usePrefsState(store, { scope: { selector: 'repo', option } });
<PrefsForm {...form} onScopeChange={setOption} />
```

A value set there has a dot, a bold name, and a reset, with what lies behind it. Any other is muted and says where it comes from. The options below with a value of their own are listed, and a press on any name goes there.

<!-- entry: rank=70 new api -->
