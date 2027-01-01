---
"@weasel-js/renderer": major
"@weasel-js/core": major
---

A paint kind's `programs` belong to that kind, so another kind, an override, or `registerProgram` can hold the same id with different source

`bind` names a program of the kind's own `programs` first, then one its `registeredPrograms` lists. Registering a kind no longer throws `ExtensionConflictError` for a program id held elsewhere, and disposing an override leaves the kind beneath drawing with its own source.

Registering a kind no longer puts its programs in `programSourceRegistry`, so `getProgramSource(id)`, `<Canvas shaders>`, `renderer.registerProgram({ id })`, and a `shader` command no longer find them, and `registerProgram(id, source, { replace: true })` no longer changes what a kind draws with. To share one program between a kind and a shader command, register it on its own and list it:

```ts
// before
registerPaintDrawKind({ id: 'stripes', programs: { stripes: source }, bind });
const command = { kind: 'shader', program: { id: 'stripes' }, bounds, uniforms };

// after
const program = registerProgram('stripes', source);
registerPaintDrawKind({ id: 'stripes', registeredPrograms: ['stripes'], bind });
const command = { kind: 'shader', program, bounds, uniforms };
```

Read a kind's sources from `paintDrawKindRegistry.get(kind)?.programs`. To change a built-in kind's shader, such as the mesh gradient's, register an override of the kind. `RenderOptions.onProgramUnavailable` is passed the kind's id second when the program is a kind's own. `DrawnPrograms`, which `canBakeTiles` and `canDrawTileOverlay` take, looks programs up by `ProgramKey`: a registered program's id, or a `KindProgram` naming the kind and the id.

<!-- entry: rank=10 breaking fix -->
