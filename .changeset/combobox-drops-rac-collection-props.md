---
'@weasel-js/ui': major
---

`ComboBox` no longer accepts React Aria's `items`, `defaultItems`, `value`, `defaultValue`, `onChange` or `selectionMode`

They drew no rows, turned filtering off, or overrode `selectedKey`, and are now type errors and dropped at run time. Give rows through `options` or `children`, and the selection through `selectedKey` and `onSelectionChange`:

```tsx
<ComboBox items={rows} value={key} onChange={setKey} />                // now a type error
<ComboBox options={rows} selectedKey={key} onSelectionChange={setKey} /> // what it meant
```

<!-- entry: breaking fix api -->
