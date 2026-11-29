---
'@weasel-js/prefs': minor
---

A view toggle can keep its setting across a reload in one line: `usePrefToggle` and `usePrefChoice` bind a control to a pref.

Both come from `@weasel-js/prefs/react`. `usePrefToggle(store, path)` takes a boolean leaf and returns `{ isSelected, onChange }` for a `Checkbox` or `Switch`. `usePrefChoice(store, path)` takes a string or number leaf and returns `{ value, onChange }` for a `SegmentedBar`, `RadioGroup` or `CycleButton`. Paths of the wrong type don't typecheck.

```tsx
const store = usePrefsStore(SCHEMA, { storage, prefix: 'dash.' });
<Checkbox {...usePrefToggle(store, 'view.collapse')}>Collapse resolved passes</Checkbox>
<SegmentedBar items={ORDERS} {...usePrefChoice(store, 'view.order')} />
```

<!-- entry: rank=10 new api -->
