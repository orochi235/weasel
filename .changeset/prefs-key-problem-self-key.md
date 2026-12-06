---
'@weasel-js/prefs': major
---

`keyProblem` catches a rename that nests a value inside another key whose slot holds the same leaf object as the renamed one.

Its fourth argument is now the key of the node being re-keyed rather than the node itself:

```ts
// before
keyProblem(taken, next, dotted, nodeAt(schema, path));
// after
keyProblem(taken, next, dotted, keyOf(path));
```

<!-- entry: fix breaking api -->
