---
"@weasel-js/kernel3d": major
---

`createInsert3dDep` with a `node` factory requires `world.scene` in its types.

`InsertOptions` accepted a world with no `scene` beside `node`, and `createInsert3dDep` then threw as it was created. Pass the scene the node goes into, or use `mint`, whose world still needs only a `viewport`:

```ts
createInsert3dDep({ world: { scene, viewport }, node });
createInsert3dDep({ world: { viewport }, mint });
```

Code that types the options itself and leaves `scene` optional has to narrow it before passing `node`.

<!-- entry: fix breaking -->
