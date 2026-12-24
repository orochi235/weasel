---
"@weasel-js/core": minor
---

`mergeVisibilityRules` merges chrome-visibility tables the way `<SceneCanvas chromeVisibility>` does

It takes any number of `VisibilityRules`, each laid over the last. A rule that is `undefined` leaves the one below it standing, where a spread
would replace it with "always visible".

<!-- entry: api -->
