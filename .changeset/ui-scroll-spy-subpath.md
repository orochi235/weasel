---
"@weasel-js/ui": minor
---

`useScrollSpy` has a subpath of its own, `@weasel-js/ui/scroll-spy`, and takes `behavior: 'instant'` to jump to a section without a smooth scroll.

`scrollTo` still scrolls smoothly by default. `TokenPanel` marks its sections for the spy, by category.

<!-- entry: api new -->
