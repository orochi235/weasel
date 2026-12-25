---
"@weasel-js/icons-plugin": major
---

`weaselIcons` in library mode refuses `variants`, which it used to accept and ignore: `WeaselIconsOptions` is now a union on `mode`.

Library mode emits no `virtual:weasel-icons` module for a variant to fill. Passing `variants` with `mode: 'library'` is now a type error, and throws when the plugin is created. Drop the option from library builds, or move it to the app build that emits the variants:

```ts
weaselIcons.vite({ mode: 'library' });
weaselIcons.vite({ mode: 'app', variants: { picker: { tags: ['tool'] } } });
```

A type that extended `WeaselIconsOptions` as an interface extends one of its two members instead.

<!-- entry: breaking fix -->
