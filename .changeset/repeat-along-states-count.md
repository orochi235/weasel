---
'@weasel-js/path-tools': major
---

A new Repeat Along Path stores the Count its settings show, so one made with only a spacing stops at 5 copies

Before, an effect made with a spacing and no count left its count unset, which paints as many copies as fit, while its form showed Count 5. The form's contract is that it shows what the effect paints, so the action now writes `count` (5 unless given). To fill the path as before, pass a count as high as you need:

```ts
run(repeatAlongAction, deps, { spacing: 10, count: 500 });
```

An effect already stored with a spacing and no count keeps painting as many as fit, and its form shows that number until Count is edited.

<!-- entry: breaking behavior fix -->
