---
"@weasel-js/forge": major
---

`story()` and `StorySpec<C, S>` require `config` where `C` has a required field, and `initialState` where `S` does not admit `null`.

A story that omits them is given `{}` and `null`, so `story<{ label: string }>({ render })` type-checked and its render read a field that was not there. Supply the schema or the initializer, or type the field as optional:

```ts
// Before
export const Primary = story<{ label: string }>({ render: ({ config }) => config.label });
// After
export const Primary = story({
  config: f.schema({ label: f.string('Save') }),
  render: ({ config }) => config.label,
});
```

`StorySpec` is now a type alias rather than an interface, so code that writes `interface X extends StorySpec<C, S>` with type parameters of its own uses an intersection instead.

<!-- entry: breaking fix -->
