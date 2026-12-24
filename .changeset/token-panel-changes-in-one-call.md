---
'@weasel-js/ui': major
'@weasel-js/labkit': major
---

`TokenPanel` hands `onChange` and `onInput` a list of `{ name, value }` changes, so a group's reset arrives as one edit

This breaks a handler written for `(name, value)`. Apply every change in the list to one state, as one undo step; a `null` value still drops the token's override:

```tsx
// before
onChange={(name, value) => write(name, value)}
// after
onChange={(changes) => writeAll(changes)} // readonly TokenChange[]
```

`TokenChange` is exported beside `OnTokenChange`.

<!-- entry: breaking fix -->
