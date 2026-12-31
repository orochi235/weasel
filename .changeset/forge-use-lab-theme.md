---
'@weasel-js/forge': minor
---

A shell config can give the workshop's chrome a live theme and density. `useLabTheme` is a hook the workshop calls as it renders, so the chrome follows any store it reads:

```ts
export default defineShellConfig({
  useLabTheme: () => {
    const prefs = usePrefs();
    return { theme: themeOf(prefs), density: prefs.density };
  },
});
```

A theme it returns wins over `labTheme`'s, and a part left out takes the workshop's default.

<!-- entry: api new -->
