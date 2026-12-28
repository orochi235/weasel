---
'@weasel-js/forge': major
---

A TypeDoc `href` is told what a link names, an export, a namespace, or a module, and is asked for a module's page too.

`TypedocTarget` is a union on `kind`, and a module has no `name`, so a callback has to say what it does with each:

```ts
// before
href: ({ modules, name }) => pageOf(modules, name)

// after
href: (target) => {
  if (target.kind === 'module') return entryPageOf(target.modules);
  if (target.kind === 'namespace') return undefined; // no page of its own
  return pageOf(target.modules, target.name);
}
```

An optional field would have let a callback go on linking a namespace to a page that does not exist.

<!-- entry: breaking fix api -->
