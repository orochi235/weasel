---
"@weasel-js/labkit": major
---

`TrialChrome` takes its config writers as one `writes` prop.

Breaking: pass `setConfig` and `draftConfig` inside it. `draftConfig` stays optional and defaults to `setConfig`; a
`draftConfig` alone, which used to be ignored, no longer typechecks.

```tsx
// Before
<TrialChrome setConfig={set} draftConfig={draft} … />
// After
<TrialChrome writes={{ setConfig: set, draftConfig: draft }} … />
```

<!-- entry: breaking api -->
