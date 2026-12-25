---
'@weasel-js/labkit': major
---

`EnumNode.labels` accepts only the enum's declared choices, so a relabeled enum can no longer offer a value outside its config type.

A schema that relabeled in a new choice declares it in `f.enum` instead:

```ts
f.enum('fast', ['fast', 'precise']).labels([{ value: 'precise', label: 'Precise' }]);
```

<!-- entry: breaking fix -->
