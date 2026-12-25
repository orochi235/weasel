---
"@weasel-js/gestures": major
"@weasel-js/routing": major
---

A route can spell a carry type, MIME filter, or target that holds a delimiter: the route grammar gained a backslash escape.

`formatRoute` writes `\)` in an arg and `\+`, `\ ` and the other sigils in a target only where the raw text would not read back, so `[*:*] carry(Shapes (2D\) + 3D)` and `[*:*] click => affordance:layer:search\+replace` round-trip, and `routesForSpec` returns such a route rather than none. A double-quoted MIME parameter is opaque to the closing paren and the `|` split, so `paste(text/plain; name="draft (1)|notes.txt")` is one glob. New `encodeMimeList` and `decodeMimeList` write and split a drop, carry, or paste arg.

Routes that read differently: a backslash before `)`, `\`, or (in a MIME arg) `|` or `"`, or before whitespace, a sigil, or `\` in a target, is now an escape, and a quoted run in a MIME arg no longer splits at `|`. `ParsedRoute.arg` for a drop, carry, or paste route holds its list as `encodeMimeList` writes it; split it with `decodeMimeList` rather than `split('|')`:

```ts
const types = decodeMimeList(parseRoute(route).arg!); // not .split('|')
```

<!-- entry: breaking new api fix -->
