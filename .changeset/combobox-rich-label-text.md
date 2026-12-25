---
'@weasel-js/ui': major
---

A `ComboBox` option or `ComboBoxItem` whose label is not plain text must give `textValue`

Without it the row could not be found by typing and blanked the input when chosen. `ComboBox`'s `options` now take `ComboBoxOption<T>`, exported, as does `useAsyncOptions`' `load`:

```tsx
options={[{ value: 'a', label: <b>Alpha</b> }]}                   // now a type error
options={[{ value: 'a', label: <b>Alpha</b>, textValue: 'Alpha' }]} // what the input shows
```

<!-- entry: breaking fix api -->
