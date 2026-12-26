---
"@weasel-js/ui": major
---

`Bar.Item` refuses children beside `rule`, which a bar drew in their place and dropped without a word.

`BarItemProps` is now a union: a rule (`rule: true`, no children) or a cell (`rule?: false`, `children`). Code that passed both draws the content as its own item:

```tsx
// before: the button was never drawn
<Bar.Item id="x" rule><Button>Save</Button></Bar.Item>
// after
<Bar.Item id="x" rule />
<Bar.Item id="save"><Button>Save</Button></Bar.Item>
```

An interface that extended `BarItemProps` extends one arm of it, or `BarItemBase`, the props both arms share, which is now exported.

<!-- entry: breaking fix api -->
