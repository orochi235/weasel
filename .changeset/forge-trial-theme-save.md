---
"@weasel-js/forge": minor
---

`ShellConfig.trialTheme` names the theme a trial shows, so the CSS Vars panel never saves edits judged on one theme into another.

Without it every trial counts as showing `weasel`. A theme with no definition file offers no save, and the panel says so.

```ts
defineShellConfig({ globals: { theme }, trialTheme: (globals) => String(globals.theme) });
```

<!-- entry: api new -->
