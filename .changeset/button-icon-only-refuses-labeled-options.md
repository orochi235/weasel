---
'@weasel-js/ui': major
---

An icon-only Button no longer accepts `leadingIcon`, `trailingIcon` or `fullWidth`, which it never drew

`ButtonIconOnly` declares them `?: never`, and `ButtonBase` no longer carries them: they are `ButtonRegular`'s. An icon-only button draws its `children` as its one icon, in a square box. `CycleButtonProps` drops `fullWidth` too.

```tsx
<Button iconOnly aria-label="Add" leadingIcon={<Plus />} />   // before: drew an empty square
<Button iconOnly aria-label="Add"><Plus /></Button>            // after
```

<!-- entry: breaking fix api -->
