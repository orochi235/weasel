---
'@weasel-js/ui': major
---

A form's reset returns `Select` to the key it started with and always reports it, so `onSelectionChange` now takes `null`

It is `null` for a select that started blank, disabled default options are restored too, and a canceled reset changes nothing. A callback typed to take a key alone no longer compiles:

```tsx
<Select options={options} selectedKey={key} onSelectionChange={(next) => next !== null && setKey(next)} />
```

<!-- entry: breaking fix -->
