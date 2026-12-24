---
"@weasel-js/modes": major
---

`useModeMachine` no longer accepts `detached` in its options

The hook always attached its machine on mount, whatever `detached` said, so removing the option from a call changes nothing at runtime. To hold off recording until you attach, make the machine with `createModeMachine({ ..., detached: true })` and call `attach()` yourself.

<!-- entry: breaking fix -->
