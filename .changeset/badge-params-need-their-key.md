---
'@weasel-js/ui': major
---

`<Badge>` refuses `shapeParams` with no `shape`, and `baseParams` meant for a different `base`, at compile time

Both used to typecheck and were then silently ignored. A shape with params now has to be named, and a base's params have to be that base's:

```tsx
<Badge shapeParams={{ teeth: 6 }}>Paid</Badge>                  // now a type error
<Badge shape="receipt" shapeParams={{ teeth: 6 }}>Paid</Badge>  // what it meant
```

A `shape` or `base` held in a variable of type `BadgeShape` or `BadgeBase` still typechecks with no params. `BadgeShapeProps` and `BadgeBaseProps` are exported, and `base` and `baseParams` moved out of `BadgeOwnProps` into `BadgeBaseProps`.

<!-- entry: breaking fix api -->
