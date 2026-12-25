---
"@weasel-js/path-tools": major
---

`createPathEditHost` with a `target` no longer compiles with `exitMode` or `id`, which it always ignored.

The target holds the open path and decides where closing leaves the machine. Drop both options beside it:

```ts
createPathEditHost({ modes, target, exitMode: 'inspect' }); // before: exitMode was ignored
createPathEditHost({ modes, target });                      // after
```

<!-- entry: fix breaking api -->
