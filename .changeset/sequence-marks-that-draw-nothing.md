---
"@weasel-js/diagram": major
---

`insertStep`, and `insertMark` through it, refuse a sequence mark that would draw nothing.

A `deactivate` where no activation is open on its participant, and a second `create` of one participant above or below the first, return the data unchanged. The Mark tool adds nothing for such a click. Data that already holds such a mark still takes other edits.

```ts
insertMark(data, { kind: 'deactivate', participant: 'b' }, at); // data, unchanged, unless an activation of 'b' is open at `at`
```


<!-- entry: breaking fix -->
