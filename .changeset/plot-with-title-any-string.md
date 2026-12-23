---
'@weasel-js/plot': major
---

`withTitle` refuses, at compile time, data whose `title` cannot hold any string, since it writes the text as typed.

This is breaking for a caller typing a title as a set of literals (`title?: 'Sales' | 'Costs'`) or as `never`: such data now fails to compile rather than coming back holding a title its type rules out. Widen the title to `string`, or check the text before setting it:

```ts
type Report = { id: string; title?: string };
withTitle(report, text);
```

<!-- entry: rank=0 breaking fix api -->
