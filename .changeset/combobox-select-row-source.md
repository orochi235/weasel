---
'@weasel-js/ui': major
---

`ComboBox` and `Select` refuse `options` and `children` together at compile time

The children were silently dropped. Give one or the other; `RowSource<O>`, exported, is the type both use:

```tsx
<ComboBox options={recent}><ComboBoxItem id="other">Other…</ComboBoxItem></ComboBox> // now a type error
<ComboBox options={[...recent, { value: 'other', label: 'Other…' }]} />                 // one source
```

<!-- entry: breaking fix api -->
